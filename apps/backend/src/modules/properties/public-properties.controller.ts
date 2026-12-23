import { Controller, Get, Param, Query } from '@nestjs/common';
import { PropertiesService } from './properties.service.js';

@Controller()
export class PublicPropertiesController {
  constructor(private readonly service: PropertiesService) {}

  @Get('properties')
  listProperties(
    @Query('city') city?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('starClass') starClass?: string,
    @Query('minRating') minRating?: string,
    @Query('minBedrooms') minBedrooms?: string,
    @Query('amenities') amenities?: string,
  ) {
    return this.service.listPublicProperties(
      city,
      page ? Number(page) : 1,
      limit ? Number(limit) : 12,
      {
        ...(starClass !== undefined && starClass !== '' ? { starClass: Number(starClass) } : {}),
        ...(minRating !== undefined && minRating !== '' ? { minRating: Number(minRating) } : {}),
        ...(minBedrooms !== undefined && minBedrooms !== '' ? { minBedrooms: Number(minBedrooms) } : {}),
        ...(amenities ? { amenities } : {}),
      },
    );
  }

  @Get('properties/meta')
  getMeta() {
    return this.service.getCatalogMeta();
  }

  @Get('properties/:slugOrId')
  getProperty(@Param('slugOrId') slugOrId: string) {
    return this.service.getPublicProperty(slugOrId);
  }

  @Get('collections')
  listCollections() {
    return this.service.listPublicCollections();
  }
}
