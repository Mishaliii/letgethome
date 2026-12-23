import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class CollectionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findPublicCollectionBySlug(slug: string) {
    return this.prisma.client.collection.findFirst({
      where: { slug: slug.trim().toLowerCase(), isActive: true },
      include: {
        items: {
          orderBy: { sortOrder: 'asc' },
          where: { property: { status: 'ACTIVE' } },
          include: {
            property: {
              select: {
                id: true,
                referenceCode: true,
                name: true,
                type: true,
                description: true,
                verified: true,
                starClass: true,
                starClassConfirmed: true,
                bedrooms: true,
                bathrooms: true,
                areaSqft: true,
                city: { select: { name: true } },
                area: { select: { name: true } },
                photos: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true } },
                amenities: {
                  orderBy: { amenity: { sortOrder: 'asc' } },
                  select: { amenity: { select: { code: true, label: true, icon: true, category: true } } },
                },
                rooms: {
                  where: { isActive: true },
                  select: { maxGuests: true, ratePlans: { where: { isActive: true }, select: { type: true, pricePaise: true } } },
                },
                reviews: { where: { isHidden: false }, select: { rating: true } },
              },
            },
          },
        },
      },
    });
  }

  async findPropertyForSimilar(slugOrId: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId);
    return this.prisma.client.property.findFirst({
      where: {
        status: 'ACTIVE',
        ...(isUuid ? { id: slugOrId } : { referenceCode: { equals: slugOrId, mode: 'insensitive' } }),
      },
      select: {
        id: true,
        cityId: true,
        areaId: true,
        rooms: {
          where: { isActive: true },
          select: { ratePlans: { where: { isActive: true }, select: { type: true, pricePaise: true } } },
        },
      },
    });
  }

  findActiveCandidatesInCity(cityId: string, excludePropertyId: string) {
    return this.prisma.client.property.findMany({
      where: { status: 'ACTIVE', cityId, id: { not: excludePropertyId } },
      select: {
        id: true,
        referenceCode: true,
        name: true,
        type: true,
        description: true,
        areaId: true,
        verified: true,
        starClass: true,
        starClassConfirmed: true,
        bedrooms: true,
        bathrooms: true,
        areaSqft: true,
        city: { select: { name: true } },
        area: { select: { name: true } },
        photos: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true } },
        amenities: {
          orderBy: { amenity: { sortOrder: 'asc' } },
          select: { amenity: { select: { code: true, label: true, icon: true, category: true } } },
        },
        rooms: {
          where: { isActive: true },
          select: { maxGuests: true, ratePlans: { where: { isActive: true }, select: { type: true, pricePaise: true } } },
        },
        reviews: { where: { isHidden: false }, select: { rating: true } },
      },
    });
  }

  listAllAdmin() {
    return this.prisma.client.collection.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { items: { orderBy: { sortOrder: 'asc' }, select: { propertyId: true } } },
    });
  }

  createCollection(data: { slug: string; title: string; subtitle: string | null; sortOrder: number }) {
    return this.prisma.client.collection.create({
      data,
      include: { items: { select: { propertyId: true } } },
    });
  }

  updateCollection(
    id: string,
    data: { title?: string; subtitle?: string | null; isActive?: boolean; sortOrder?: number },
  ) {
    return this.prisma.client.collection.update({
      where: { id },
      data,
      include: { items: { orderBy: { sortOrder: 'asc' }, select: { propertyId: true } } },
    });
  }

  async replaceItems(collectionId: string, propertyIds: string[]) {
    return this.prisma.client.$transaction(async (tx) => {
      await tx.collectionItem.deleteMany({ where: { collectionId } });
      if (propertyIds.length > 0) {
        await tx.collectionItem.createMany({
          data: propertyIds.map((propertyId, idx) => ({ collectionId, propertyId, sortOrder: idx })),
        });
      }
      return tx.collection.findUniqueOrThrow({
        where: { id: collectionId },
        include: { items: { orderBy: { sortOrder: 'asc' }, select: { propertyId: true } } },
      });
    });
  }
}
