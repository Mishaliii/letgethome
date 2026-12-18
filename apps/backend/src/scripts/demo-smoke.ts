import dotenv from 'dotenv';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import jwt from 'jsonwebtoken';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { configureApp } from '../app.setup.js';
import { PrismaService } from '../prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

async function runSmoke(): Promise<void> {
  const app = await NestFactory.create(AppModule, { rawBody: true, logger: ['error', 'warn'] });
  configureApp(app);
  await app.listen(0);

  const server = app.getHttpServer();
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 4000;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;
  const prisma = app.get(PrismaService);

  let bookingId: string | null = null;
  let guestId: string | null = null;
  const idempotencyKeys: string[] = [];

  try {
    console.log('1. Search active stays in Kochi...');
    const searchRes = await fetch(`${baseUrl}/search?q=Kochi&type=HOURLY&guests=2`);
    if (!searchRes.ok) throw new Error(`Search failed: ${searchRes.status}`);
    const searchData = (await searchRes.json()) as { items: Array<{ id: string; name: string }> };
    if (!searchData.items.length) throw new Error('Search returned 0 stays');
    const property = searchData.items[0];
    console.log(`   Found property: ${property.name} (${property.id})`);

    const propRes = await fetch(`${baseUrl}/properties/${property.id}`);
    const propDetail = (await propRes.json()) as {
      rooms: Array<{ id: string; ratePlans: Array<{ id: string; type: string; slotHours: number | null }> }>;
    };
    const room = propDetail.rooms[0];
    const hourlyPlan = room.ratePlans.find((rp) => rp.type === 'HOURLY');
    if (!room || !hourlyPlan) throw new Error('No hourly room/ratePlan found');

    const guest = await prisma.client.user.create({
      data: {
        email: `smoke-${Date.now()}@letgethome.com`,
        name: 'Smoke Test Guest',
        role: 'GUEST',
        referralCode: `SMK${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      },
    });
    guestId = guest.id;
    const token = jwt.sign({ sub: guest.id, email: guest.email, role: 'GUEST' }, process.env.JWT_SECRET!, {
      expiresIn: '15m',
    });

    const startAt = new Date(Date.now() + 120 * 3600_000).toISOString();
    const hours = hourlyPlan.slotHours ?? 3;
    const bookingPayload = { roomId: room.id, ratePlanId: hourlyPlan.id, type: 'HOURLY', startAt, hours };
    console.log('2. Request booking quote...');
    const quoteRes = await fetch(`${baseUrl}/bookings/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(bookingPayload),
    });
    if (!quoteRes.ok) throw new Error(`Quote failed: ${quoteRes.status} ${await quoteRes.text()}`);
    const quote = (await quoteRes.json()) as { totalAmountPaise: number; gstPaise: number };
    console.log(`   Quote total: ₹${quote.totalAmountPaise / 100} (GST: ₹${quote.gstPaise / 100})`);

    const createKey = `smoke-create-${crypto.randomUUID()}`;
    idempotencyKeys.push(`booking:create:${guest.id}:${createKey}`);
    console.log('3. Create booking hold...');
    const createRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'Idempotency-Key': createKey,
      },
      body: JSON.stringify(bookingPayload),
    });
    if (!createRes.ok) throw new Error(`Create booking failed: ${createRes.status} ${await createRes.text()}`);
    const created = (await createRes.json()) as { id: string; status: string };
    bookingId = created.id;
    console.log(`   Booking created: ${bookingId} (${created.status})`);

    console.log('4. Create payment order & capture mock payment...');
    const orderRes = await fetch(`${baseUrl}/payments/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ bookingId }),
    });
    if (!orderRes.ok) throw new Error(`Create order failed: ${orderRes.status} ${await orderRes.text()}`);
    const order = (await orderRes.json()) as { providerOrderId: string };

    const payRes = await fetch(`${baseUrl}/payments/mock/success/${encodeURIComponent(order.providerOrderId)}`);
    if (!payRes.ok) throw new Error(`Mock payment failed: ${payRes.status} ${await payRes.text()}`);
    const paid = (await payRes.json()) as { status: string };
    console.log(`   Payment captured: booking status = ${paid.status}`);

    const cancelKey = `smoke-cancel-${crypto.randomUUID()}`;
    idempotencyKeys.push(`booking:cancel:${guest.id}:${bookingId}:${cancelKey}`);
    console.log('5. Cancel booking...');
    const cancelRes = await fetch(`${baseUrl}/bookings/${bookingId}/cancel`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'Idempotency-Key': cancelKey,
      },
      body: JSON.stringify({ refundTo: 'ORIGINAL' }),
    });
    if (!cancelRes.ok) throw new Error(`Cancel failed: ${cancelRes.status} ${await cancelRes.text()}`);
    const cancelled = (await cancelRes.json()) as { status: string; refundPaise: number };
    console.log(`   Booking cancelled: ${cancelled.status}, refund = ₹${cancelled.refundPaise / 100}`);
  } finally {
    console.log('6. Cleaning up smoke test rows...');
    const smokeUsers = await prisma.client.user.findMany({
      where: {
        OR: [
          ...(guestId ? [{ id: guestId }] : []),
          { email: { startsWith: 'smoke-' } },
        ],
      },
      select: { id: true },
    });
    const uIds = smokeUsers.map((u) => u.id);
    if (uIds.length > 0) {
      const smokeBookings = await prisma.client.booking.findMany({
        where: { guestId: { in: uIds } },
        select: { id: true },
      });
      const bIds = smokeBookings.map((b) => b.id);
      if (bIds.length > 0) {
        await prisma.client.refund.deleteMany({ where: { bookingId: { in: bIds } } });
        await prisma.client.ledgerEntry.deleteMany({ where: { bookingId: { in: bIds } } });
        await prisma.client.payment.deleteMany({ where: { bookingId: { in: bIds } } });
        await prisma.client.booking.deleteMany({ where: { id: { in: bIds } } });
      }
      await prisma.client.user.deleteMany({ where: { id: { in: uIds } } });
    }
    if (idempotencyKeys.length > 0) {
      await prisma.client.idempotencyKey.deleteMany({ where: { key: { in: idempotencyKeys } } });
    }
    await app.close();
  }
}

runSmoke()
  .then(() => {
    console.log('Smoke test passed and cleaned up.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Smoke test failed:', err);
    process.exit(1);
  });
