import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from '../app.module.js';
import { configureApp } from '../app.setup.js';
import { PrismaService } from '../prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

async function exportOpenApi(): Promise<void> {
  const app = await NestFactory.create(AppModule, { logger: false });
  app.get(PrismaService);
  configureApp(app);
  const config = new DocumentBuilder()
    .setTitle('Let Get Home API')
    .setDescription('Phase 1 REST API for Guest Web, Owner Panel, Admin Panel, and future Flutter app.')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);
  const outPath = path.resolve(__dirname, '../../openapi.json');
  await fs.writeFile(outPath, JSON.stringify(document, null, 2), 'utf8');
  await app.close();
  process.exit(0);
}

exportOpenApi();
