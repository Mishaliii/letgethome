import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MAILER_PROVIDER, type MailerProvider } from '../src/modules/auth/mailer.interface.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('Owner Listing Fields & Admin Star-Class Confirmation', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentOtps = new Map<string, string>();
  const createdPropIds: string[] = [];

  const mockMailer: MailerProvider = {
    async sendOtp(email: string, code: string) {
      sentOtps.set(email, code);
    },
  };

  async function loginAs(email: string): Promise<string> {
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email }).expect(200);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email, code: sentOtps.get(email) })
      .expect(200);
    return res.body.accessToken as string;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAILER_PROVIDER)
      .useValue(mockMailer)
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.client.otpCode.deleteMany({
      where: { email: { in: ['owner1@letgethome.com', 'admin@letgethome.com'] } },
    });
  });

  afterAll(async () => {
    if (prisma && createdPropIds.length > 0) {
      await prisma.client.auditLog.deleteMany({ where: { entityId: { in: createdPropIds } } });
      await prisma.client.property.deleteMany({ where: { id: { in: createdPropIds } } });
    }
    if (app) await app.close();
  });

  it('sanitizes plain text, rejects incomplete submit with fieldErrors, keeps proposed starClass unconfirmed until admin confirms, and saves room/nearby/FAQ data', async () => {
    const ownerToken = await loginAs('owner1@letgethome.com');
    const adminToken = await loginAs('admin@letgethome.com');

    const city = await prisma.client.city.findFirstOrThrow({ where: { slug: 'kochi' }, include: { areas: true } });
    const amenities = await prisma.client.amenity.findMany({ take: 2 });

    // Create minimal property with HTML attempt and proposed starClass=4
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/owner/properties')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: '<b>Fort Harbour</b> Stay',
        type: 'HOMESTAY',
        description: '<script>alert(1)</script>Calm waterside rooms.',
        addressLine: 'Princess St, Fort Kochi',
        cityId: city.id,
        areaId: city.areas[0].id,
        lat: 9.965,
        lng: 76.242,
        starClass: 4,
      })
      .expect(201);

    const propId = createRes.body.id as string;
    createdPropIds.push(propId);
    expect(createRes.body.name).toBe('Fort Harbour Stay');
    expect(createRes.body.description).toBe('alert(1)Calm waterside rooms.');
    expect(createRes.body.starClass).toBe(4);
    expect(createRes.body.starClassConfirmed).toBe(false);

    // Submitting incomplete listing fails with structured fieldErrors
    const badSubmit = await request(app.getHttpServer())
      .post(`/api/v1/owner/properties/${propId}/submit`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(400);
    expect(badSubmit.body.fieldErrors.about).toBeTruthy();
    expect(badSubmit.body.fieldErrors.photos).toBeTruthy();
    expect(badSubmit.body.fieldErrors.rooms).toBeTruthy();

    // Update V2 fields, nearby places, FAQs, photo, and room with amenities
    await request(app.getHttpServer())
      .patch(`/api/v1/owner/properties/${propId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        bedrooms: 2,
        bathrooms: 2,
        areaSqft: 920,
        yearOpened: 2022,
        totalRooms: 6,
        about: '<b>Restored</b> timber courtyard stay walking distance from Fort Kochi beach.',
        highlights: [{ iconKey: 'sun', title: '<i>Sunny</i> Patio', text: 'Shaded garden seating.' }],
        languagesSpoken: ['English', 'Malayalam'],
        breakfastPricePaise: 25000,
        wifiFeePaise: 0,
        announcements: '<i>Early</i> bag drop welcome.',
      })
      .expect(200);

    await request(app.getHttpServer())
      .put(`/api/v1/owner/properties/${propId}/nearby-places`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ places: [{ name: '<b>Fort Kochi</b> Ferry', type: 'transport', distanceKm: 0.6 }] })
      .expect(200);

    await request(app.getHttpServer())
      .put(`/api/v1/owner/properties/${propId}/faqs`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ faqs: [{ question: '<i>Breakfast</i> time?', answer: 'Served from <b>8 AM</b>.' }] })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/owner/properties/${propId}/photos`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ storageKey: 'stays/test-owner-v2.png', url: '/demo/hero-1.webp', isCover: true })
      .expect(201);

    const roomRes = await request(app.getHttpServer())
      .post(`/api/v1/owner/properties/${propId}/rooms`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Veranda Room',
        roomType: 'Deluxe',
        maxGuests: 2,
        bedSummary: '<b>1 Queen</b> bed',
        bathSummary: '1 Attached',
        sizeSqm: 28,
        viewTags: ['city', 'beach'],
        hasKitchen: false,
        hasBalcony: true,
        bathroomCount: 1,
      })
      .expect(201);
    expect(roomRes.body.bedSummary).toBe('1 Queen bed');

    await request(app.getHttpServer())
      .put(`/api/v1/owner/rooms/${roomRes.body.id}/amenities`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ amenityIds: amenities.map((a) => a.id) })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/owner/properties/${propId}/submit`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(201);

    // Owner non-admin cannot confirm starClass
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/properties/${propId}/star-class`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ starClass: 4, confirmed: true })
      .expect(403);

    // Admin approves & confirms starClass with audit log
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/properties/${propId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const publicBeforeConfirm = await request(app.getHttpServer()).get(`/api/v1/properties/${propId}`).expect(200);
    expect(publicBeforeConfirm.body.starClass).toBeNull();
    expect(publicBeforeConfirm.body.about).toBe('Restored timber courtyard stay walking distance from Fort Kochi beach.');
    expect(publicBeforeConfirm.body.faqs[0].question).toBe('Breakfast time?');
    expect(publicBeforeConfirm.body.faqs[0].answer).toBe('Served from 8 AM.');
    expect(publicBeforeConfirm.body.nearbyPlaces[0].name).toBe('Fort Kochi Ferry');

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/properties/${propId}/star-class`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ starClass: 4, confirmed: true })
      .expect(200);

    const publicAfterConfirm = await request(app.getHttpServer()).get(`/api/v1/properties/${propId}`).expect(200);
    expect(publicAfterConfirm.body.starClass).toBe(4);

    const audit = await prisma.client.auditLog.findFirst({
      where: { entityId: propId, action: 'PROPERTY_STAR_CLASS_UPDATED' },
    });
    expect(audit).toBeTruthy();
  });
});
