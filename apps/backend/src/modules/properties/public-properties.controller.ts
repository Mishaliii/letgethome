import { Body, Controller, Get, Param, Put, Query, UseGuards } from '@nestjs/common';
import { PublicCache } from '../../common/public-cache.interceptor.js';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { PropertiesService } from './properties.service.js';
import { PropertyNotesService, UpsertPropertyNoteDto } from './property-notes.service.js';

@Controller()
export class PublicPropertiesController {
  constructor(
    private readonly service: PropertiesService,
    private readonly notes: PropertyNotesService,
  ) {}

  @Get('properties')
  @PublicCache()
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
  @PublicCache()
  getMeta() {
    return this.service.getCatalogMeta();
  }

  @Get('properties/:slugOrId/bundle')
  @PublicCache()
  getPropertyBundle(@Param('slugOrId') slugOrId: string) {
    return this.service.getPublicPropertyBundle(slugOrId);
  }

  @Get('properties/:slugOrId')
  @PublicCache()
  getProperty(@Param('slugOrId') slugOrId: string) {
    return this.service.getPublicProperty(slugOrId);
  }

  @Get('collections')
  @PublicCache()
  listCollections() {
    return this.service.listPublicCollections();
  }

  @Get('properties/:slugOrId/note')
  @UseGuards(JwtAuthGuard)
  getMyNote(@CurrentUser() user: AuthenticatedUser, @Param('slugOrId') slugOrId: string) {
    return this.notes.getNote(user.userId, slugOrId);
  }

  @Put('properties/:slugOrId/note')
  @UseGuards(JwtAuthGuard)
  upsertMyNote(
    @CurrentUser() user: AuthenticatedUser,
    @Param('slugOrId') slugOrId: string,
    @Body() dto: UpsertPropertyNoteDto,
  ) {
    return this.notes.upsertNote(user.userId, slugOrId, dto.note);
  }
}
