import { jest } from '@jest/globals';
import dotenv from 'dotenv';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MAILER_PROVIDER, type MailerProvider } from '../src/modules/auth/mailer.interface.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');
const backendDir = path.join(repoRoot, 'apps/backend');
dotenv.config({ path: path.join(repoRoot, '.env') });

describe('demo-accounts: seeding, password-only login gating, demo:clear, and go-live check', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let origDemoAccounts: string | undefined;

  const demoUserPass = 'DemoUser2026!';
  const demoOwnerPass = 'DemoOwner2026!';
  const demoAdminPass = 'DemoAdmin2026!';

  function runCli(scriptRel: string, extraEnv: Record<string, string | undefined> = {}) {
    return spawnSync('node', [scriptRel], {
      cwd: backendDir,
      env: { ...process.env, ...extraEnv } as NodeJS.ProcessEnv,
      encoding: 'utf8',
    });
  }

  beforeAll(async () => {
    jest.setTimeout(30_000);
    origDemoAccounts = process.env.DEMO_ACCOUNTS;

    const noopMailer: MailerProvider = {
      sendOtp: async () => {},
      sendGiftCard: async () => {},
      sendEmail: async () => {},
    };
    const modRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAILER_PROVIDER)
      .useValue(noopMailer)
      .compile();

    app = modRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  }, 30_000);

  afterAll(async () => {
    process.env.DEMO_ACCOUNTS = origDemoAccounts;
    runCli('dist/scripts/demo-clear.js');
    await app?.close();
  });

  it('creates 8 demo accounts idempotently, gates password-only login on DEMO_ACCOUNTS=true, clears cleanly, and passes go-live check', async () => {
    const cliEnv = {
      NODE_ENV: 'development',
      DEMO_ACCOUNTS: 'true',
      DEMO_USER_PASSWORD: demoUserPass,
      DEMO_OWNER_PASSWORD: demoOwnerPass,
      DEMO_ADMIN_PASSWORD: demoAdminPass,
    };

    // Refuses to run when DEMO_ACCOUNTS is not true
    const blockedCli = runCli('dist/scripts/demo-accounts.js', { ...cliEnv, DEMO_ACCOUNTS: 'false' });
    expect(blockedCli.status).not.toBe(0);

    // Runs cleanly & idempotently without printing passwords
    const run1 = runCli('dist/scripts/demo-accounts.js', cliEnv);
    expect(run1.status).toBe(0);
    expect(run1.stdout).not.toContain(demoUserPass);
    expect(run1.stdout).not.toContain(demoOwnerPass);
    expect(run1.stdout).not.toContain(demoAdminPass);

    const run2 = runCli('dist/scripts/demo-accounts.js', cliEnv);
    expect(run2.status).toBe(0);

    const users = await prisma.client.user.findMany({
      where: { isDemo: true },
      include: { ownerProfile: { include: { properties: true } } },
    });
    expect(users.length).toBe(8);

    const owner1 = users.find((u) => u.email === 'owner1@demo.letgethome.test');
    const owner2 = users.find((u) => u.email === 'owner2@demo.letgethome.test');
    const owner3 = users.find((u) => u.email === 'owner3@demo.letgethome.test');
    expect(owner1?.ownerProfile?.status).toBe('APPROVED');
    expect(owner1?.ownerProfile?.properties.length).toBe(1);
    expect(owner2?.ownerProfile?.status).toBe('APPROVED');
    expect(owner2?.ownerProfile?.properties.length).toBe(0);
    expect(owner3?.ownerProfile?.status).toBe('PENDING');

    const completedDemoBooking = await prisma.client.booking.findUnique({ where: { referenceCode: 'BK-DEMO-REV1' } });
    expect(completedDemoBooking?.status).toBe('COMPLETED');

    // Password-only auth works while DEMO_ACCOUNTS=true (including admin1 with no OTP)
    process.env.DEMO_ACCOUNTS = 'true';
    const srv = app.getHttpServer();
    const userLogin = await request(srv)
      .post('/api/v1/auth/login')
      .send({ email: 'user1@demo.letgethome.test', password: demoUserPass, expectedRole: 'GUEST' })
      .expect(200);
    expect(userLogin.body.user.isDemo).toBe(true);

    const adminLogin = await request(srv)
      .post('/api/v1/auth/admin/login/start')
      .send({ email: 'admin1@demo.letgethome.test', password: demoAdminPass })
      .expect(200);
    expect(adminLogin.body.requiresOtp).toBe(false);
    expect(adminLogin.body.auth.user.isDemo).toBe(true);

    // Demo accounts cannot use OTP endpoint
    await request(srv)
      .post('/api/v1/auth/otp/request')
      .send({ email: 'user1@demo.letgethome.test' })
      .expect(400);

    // Disabling DEMO_ACCOUNTS immediately rejects demo logins
    process.env.DEMO_ACCOUNTS = 'false';
    await request(srv)
      .post('/api/v1/auth/login')
      .send({ email: 'user1@demo.letgethome.test', password: demoUserPass })
      .expect(401);
    await request(srv)
      .post('/api/v1/auth/admin/login/start')
      .send({ email: 'admin1@demo.letgethome.test', password: demoAdminPass })
      .expect(401);

    // go-live fails while DEMO_ACCOUNTS=true AND while demo rows still exist in DB
    const goLiveFailFlag = runCli('dist/scripts/go-live.js', { ...cliEnv, DEMO_MODE: 'false', DEMO_PAYMENTS: 'false', ADMIN_REQUIRE_OTP: 'true' });
    expect(goLiveFailFlag.status).toBe(1);

    const goLiveFailRows = runCli('dist/scripts/go-live.js', {
      ...cliEnv,
      DEMO_ACCOUNTS: 'false',
      DEMO_MODE: 'false',
      DEMO_PAYMENTS: 'false',
      ADMIN_REQUIRE_OTP: 'true',
      JWT_SECRET: 'prod-secret-value-over-16-chars',
      CRON_SECRET: 'prod-cron-secret-1234',
    });
    expect(goLiveFailRows.status).toBe(1);

    // demo:clear removes demo rows cleanly -> go-live passes cleanly
    const cleared = runCli('dist/scripts/demo-clear.js', cliEnv);
    expect(cleared.status).toBe(0);
    expect(await prisma.client.user.count({ where: { isDemo: true } })).toBe(0);

    const goLivePass = runCli('dist/scripts/go-live.js', {
      ...cliEnv,
      DEMO_ACCOUNTS: 'false',
      DEMO_MODE: 'false',
      DEMO_PAYMENTS: 'false',
      ADMIN_REQUIRE_OTP: 'true',
      JWT_SECRET: 'prod-secret-value-over-16-chars',
      CRON_SECRET: 'prod-cron-secret-1234',
    });
    expect(goLivePass.status).toBe(0);
  }, 25_000);
});
