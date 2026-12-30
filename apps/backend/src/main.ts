import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { assertSafePaymentStartup } from './modules/payments/payment-mode.util.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

async function bootstrap(): Promise<void> {
  if (process.env.DEMO_MODE === 'true' && process.env.NODE_ENV === 'production') {
    console.error('[api] FATAL: DEMO_MODE=true is forbidden when NODE_ENV=production');
    process.exit(1);
  }

  let paymentConfig: ReturnType<typeof assertSafePaymentStartup>;
  try {
    paymentConfig = assertSafePaymentStartup();
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }

  const t0 = performance.now();
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const tCreate = performance.now() - t0;

  const tSetupStart = performance.now();
  configureApp(app);
  if (process.env.NODE_ENV !== 'production') {
    const { DocumentBuilder, SwaggerModule } = await import('@nestjs/swagger');
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Let Get Home API')
      .setDescription('Phase 1 REST API')
      .setVersion('1.0.0')
      .addBearerAuth()
      .build();
    const doc = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, doc);
  }
  const tSetup = performance.now() - tSetupStart;

  const tListenStart = performance.now();
  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port, '127.0.0.1');
  const tListen = performance.now() - tListenStart;

  const totalMs = Math.round(performance.now() - t0);
  const phases = [
    { name: 'NestFactory.create', ms: Math.round(tCreate) },
    { name: 'Swagger/setup', ms: Math.round(tSetup) },
    { name: 'app.listen', ms: Math.round(tListen) },
  ].sort((a, b) => b.ms - a.ms);

  console.log(
    `[api] Ready on http://127.0.0.1:${port} in ${totalMs}ms (dominant: ${phases[0].name} ${phases[0].ms}ms; others: ${phases[1].name} ${phases[1].ms}ms, ${phases[2].name} ${phases[2].ms}ms)`,
  );
  console.log(
    `[api] Payments: provider=${paymentConfig.provider}, demoPayments=${paymentConfig.demoPaymentsEnabled ? 'enabled' : 'disabled'}`,
  );
  if (process.env.ADMIN_REQUIRE_OTP?.trim().toLowerCase() === 'false') {
    console.warn('[api] SECURITY WARNING: ADMIN_REQUIRE_OTP=false — admin password-only login is enabled!');
  }
}

bootstrap().catch((err) => {
  console.error('[api] Failed to start backend:', err instanceof Error ? err.message : err);
  process.exit(1);
});
