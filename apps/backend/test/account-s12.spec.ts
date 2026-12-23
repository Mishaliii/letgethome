import dotenv from 'dotenv';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import jwt from 'jsonwebtoken';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('S12: Account profile & booking cancel preview', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let guest1Token: string;
  let guest2Token: string;
  let guest1Id: string;
  let roomId: string;
  let ratePlanId: string;
  const createdUserIds: string[] = [];
  const createdBookingIds: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const room = await prisma.client.room.findFirstOrThrow({
      where: { isActive: true, property: { status: 'ACTIVE' } },
      include: { ratePlans: { where: { isActive: true, type: 'HOURLY' }, take: 1 } },
    });
    roomId = room.id;
    ratePlanId = room.ratePlans[0].id;

    const g1 = await prisma.client.user.create({
      data: {
        email: `s12-g1-${Date.now()}@letgethome.com`,
        name: 'S12 Guest One',
        role: 'GUEST',
        referralCode: `S12A${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      },
    });
    const g2 = await prisma.client.user.create({
      data: {
        email: `s12-g2-${Date.now()}@letgethome.com`,
        name: 'S12 Guest Two',
        role: 'GUEST',
        referralCode: `S12B${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      },
    });
    createdUserIds.push(g1.id, g2.id);
    guest1Id = g1.id;

    const secret = process.env.JWT_SECRET!;
    guest1Token = jwt.sign({ sub: g1.id, email: g1.email, role: 'GUEST' }, secret, { expiresIn: '1h' });
    guest2Token = jwt.sign({ sub: g2.id, email: g2.email, role: 'GUEST' }, secret, { expiresIn: '1h' });
  });

  afterAll(async () => {
    if (prisma) {
      if (createdBookingIds.length > 0) {
        await prisma.client.ledgerEntry.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
        await prisma.client.refund.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
        await prisma.client.payment.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
        await prisma.client.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
      }
      if (createdUserIds.length > 0) {
        for (const uid of createdUserIds) {
          await prisma.client.idempotencyKey.deleteMany({ where: { key: { contains: uid } } });
        }
        await prisma.client.user.deleteMany({ where: { id: { in: createdUserIds } } });
      }
    }
    if (app) await app.close();
  });

  it('updates and returns profile phone and referralCode via /users/me', async () => {
    const phone = `+9198${String(Date.now()).slice(-8)}`;
    const patchRes = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({ name: 'Updated Guest', phone });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.name).toBe('Updated Guest');
    expect(patchRes.body.phone).toBe(phone);
    expect(patchRes.body.referralCode).toBeTruthy();

    const getRes = await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${guest1Token}`);

    expect(getRes.status).toBe(200);
    expect(getRes.body.phone).toBe(phone);
  });

  it('returns cancellation refund preview using admin_settings and blocks non-owner preview', async () => {
    const startAt = new Date(Date.now() + 10 * 86_400_000);
    const endAt = new Date(startAt.getTime() + 3 * 3_600_000);
    const booking = await prisma.client.booking.create({
      data: {
        referenceCode: `LGH-S12-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        guestId: guest1Id,
        roomId,
        ratePlanId,
        bookingType: 'HOURLY',
        status: 'CONFIRMED',
        startAt,
        endAt,
        bufferEndAt: new Date(endAt.getTime() + 3_600_000),
        baseAmountPaise: 100_000,
        discountPaise: 0,
        walletUsedPaise: 0,
        gstPaise: 12_000,
        totalAmountPaise: 112_000,
        commissionPaise: 15_000,
      },
    });
    createdBookingIds.push(booking.id);

    const previewRes = await request(app.getHttpServer())
      .get(`/api/v1/bookings/${booking.id}/cancel-preview`)
      .set('Authorization', `Bearer ${guest1Token}`);

    expect(previewRes.status).toBe(200);
    expect(previewRes.body.freeCancellation).toBe(true);
    expect(previewRes.body.refundPaise).toBe(112_000);

    const forbiddenRes = await request(app.getHttpServer())
      .get(`/api/v1/bookings/${booking.id}/cancel-preview`)
      .set('Authorization', `Bearer ${guest2Token}`);

    expect(forbiddenRes.status).toBe(403);
  });
});
