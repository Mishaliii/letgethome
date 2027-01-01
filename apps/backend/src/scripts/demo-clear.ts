import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { loadScriptEnv } from './script-env.util.js';

async function main(): Promise<void> {
  loadScriptEnv();
  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL or DIRECT_URL is required.');

  const pool = new pg.Pool({ connectionString });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const demoUsers = await prisma.user.findMany({
      where: { OR: [{ isDemo: true }, { email: { endsWith: '@demo.letgethome.test' } }] },
      select: { id: true, email: true },
    });
    const userIds = demoUsers.map((u) => u.id);
    const emails = demoUsers.map((u) => u.email);

    const demoOwners = userIds.length
      ? await prisma.ownerProfile.findMany({ where: { userId: { in: userIds } }, select: { id: true } })
      : [];
    const ownerIds = demoOwners.map((o) => o.id);

    const demoProps = await prisma.property.findMany({
      where: { OR: [{ referenceCode: { startsWith: 'LGH-DEMO-' } }, ...(ownerIds.length ? [{ ownerId: { in: ownerIds } }] : [])] },
      select: { id: true },
    });
    const propIds = demoProps.map((p) => p.id);

    const demoRooms = propIds.length
      ? await prisma.room.findMany({ where: { propertyId: { in: propIds } }, select: { id: true } })
      : [];
    const roomIds = demoRooms.map((r) => r.id);

    const demoBookings = await prisma.booking.findMany({
      where: {
        OR: [
          { referenceCode: { startsWith: 'BK-DEMO-' } },
          ...(userIds.length ? [{ guestId: { in: userIds } }] : []),
          ...(roomIds.length ? [{ roomId: { in: roomIds } }] : []),
        ],
      },
      select: { id: true },
    });
    const bookingIds = demoBookings.map((b) => b.id);

    if (bookingIds.length) {
      await prisma.review.deleteMany({ where: { bookingId: { in: bookingIds } } });
      await prisma.refund.deleteMany({ where: { bookingId: { in: bookingIds } } });
      await prisma.payment.deleteMany({ where: { bookingId: { in: bookingIds } } });
      await prisma.ledgerEntry.deleteMany({ where: { bookingId: { in: bookingIds } } });
      await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    }

    if (propIds.length) {
      await prisma.review.deleteMany({ where: { propertyId: { in: propIds } } });
      await prisma.document.deleteMany({ where: { propertyId: { in: propIds } } });
      await prisma.propertyPhoto.deleteMany({ where: { propertyId: { in: propIds } } });
      await prisma.ratePlan.deleteMany({ where: { room: { propertyId: { in: propIds } } } });
      await prisma.room.deleteMany({ where: { propertyId: { in: propIds } } });
      await prisma.property.deleteMany({ where: { id: { in: propIds } } });
    }

    if (ownerIds.length) {
      await prisma.document.deleteMany({ where: { ownerId: { in: ownerIds } } });
      await prisma.ledgerEntry.deleteMany({ where: { ownerId: { in: ownerIds } } });
      await prisma.payout.deleteMany({ where: { ownerId: { in: ownerIds } } });
      await prisma.ownerProfile.deleteMany({ where: { id: { in: ownerIds } } });
    }

    if (userIds.length) {
      await prisma.auditLog.deleteMany({
        where: { OR: [{ actorId: { in: userIds } }, { entityId: { in: [...userIds, ...ownerIds, ...propIds] } }] },
      });
      await prisma.refreshToken.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.wallet.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }

    if (emails.length) {
      await prisma.otpCode.deleteMany({ where: { email: { in: emails } } });
      await prisma.pendingSignup.deleteMany({ where: { email: { in: emails } } });
      await prisma.loginAttempt.deleteMany({ where: { scopeKey: { in: emails.map((e) => `email:${e}`) } } });
    }

    console.log(`Cleared ${userIds.length} demo user(s), ${propIds.length} demo stay(s), and ${bookingIds.length} demo booking(s).`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

void main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
