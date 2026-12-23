import dotenv from 'dotenv';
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

describe('Detail V2b: Private Property Notes & Review Length/FirstName Metadata', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let userOneToken: string;
  let userTwoToken: string;
  let userOneId: string;
  let userTwoId: string;
  let propertyId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const guests = await prisma.client.user.findMany({ where: { role: 'GUEST' }, take: 2 });
    if (guests.length < 2) {
      throw new Error('Expected at least 2 seeded GUEST users for isolation test');
    }
    userOneId = guests[0].id;
    userTwoId = guests[1].id;
    userOneToken = jwt.sign({ sub: guests[0].id, email: guests[0].email, role: 'GUEST' }, process.env.JWT_SECRET!, {
      expiresIn: '1h',
    });
    userTwoToken = jwt.sign({ sub: guests[1].id, email: guests[1].email, role: 'GUEST' }, process.env.JWT_SECRET!, {
      expiresIn: '1h',
    });

    const prop = await prisma.client.property.findUniqueOrThrow({ where: { referenceCode: 'LGH-KOC-001' } });
    propertyId = prop.id;
  });

  afterAll(async () => {
    if (prisma && propertyId) {
      await prisma.client.propertyNote.deleteMany({
        where: { propertyId, userId: { in: [userOneId, userTwoId] } },
      });
    }
    if (app) await app.close();
  });

  it('requires authentication for GET and PUT /properties/:slugOrId/note', async () => {
    await request(app.getHttpServer()).get('/api/v1/properties/LGH-KOC-001/note').expect(401);
    await request(app.getHttpServer())
      .put('/api/v1/properties/LGH-KOC-001/note')
      .send({ note: 'Private note' })
      .expect(401);
  });

  it('isolates private notes per user, enforces 500-char limit, and clears on empty note', async () => {
    const overLimit = 'a'.repeat(501);
    await request(app.getHttpServer())
      .put('/api/v1/properties/LGH-KOC-001/note')
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ note: overLimit })
      .expect(400);

    const saveRes = await request(app.getHttpServer())
      .put('/api/v1/properties/LGH-KOC-001/note')
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ note: 'Ask host for early check-in near Fort Kochi.' })
      .expect(200);
    expect(saveRes.body.note).toBe('Ask host for early check-in near Fort Kochi.');
    expect(saveRes.body.propertyId).toBe(propertyId);

    const getUserOne = await request(app.getHttpServer())
      .get('/api/v1/properties/LGH-KOC-001/note')
      .set('Authorization', `Bearer ${userOneToken}`)
      .expect(200);
    expect(getUserOne.body.note).toBe('Ask host for early check-in near Fort Kochi.');

    const getUserTwo = await request(app.getHttpServer())
      .get('/api/v1/properties/LGH-KOC-001/note')
      .set('Authorization', `Bearer ${userTwoToken}`)
      .expect(200);
    expect(getUserTwo.body.note).toBe('');
    expect(getUserTwo.body.updatedAt).toBeNull();

    const clearRes = await request(app.getHttpServer())
      .put('/api/v1/properties/LGH-KOC-001/note')
      .set('Authorization', `Bearer ${userOneToken}`)
      .send({ note: '   ' })
      .expect(200);
    expect(clearRes.body.note).toBe('');
    expect(clearRes.body.updatedAt).toBeNull();
  });

  it('includes guestFirstName and lengthOfStay in GET /properties/:slugOrId/reviews', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/properties/LGH-KOC-001/reviews').expect(200);
    expect(res.body.items.length).toBeGreaterThanOrEqual(1);
    const first = res.body.items[0];
    expect(typeof first.guestFirstName).toBe('string');
    expect(first.guestFirstName.length).toBeGreaterThan(0);
    expect(typeof first.lengthOfStay).toBe('string');
    expect(first.lengthOfStay).toMatch(/\b(hr|hrs|night|nights)\b/);
  });
});
