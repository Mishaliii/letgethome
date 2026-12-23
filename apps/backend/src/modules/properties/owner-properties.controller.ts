import { Body, Controller, Delete, Get, Param, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { UserRole } from '@letgethome/types';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ApprovedOwnerGuard } from '../auth/guards/approved-owner.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import {
  AttachPhotoDto,
  CreatePropertyDto,
  CreateRoomBlockDto,
  CreateRoomDto,
  SetAmenitiesDto,
  SetCoverPhotoDto,
  SetNearbyPlacesDto,
  SetPropertyFaqsDto,
  SetRatePlansDto,
  UpdatePropertyDto,
  UpdateRoomDto,
} from './dto/property.dto.js';
import { PropertiesService } from './properties.service.js';

@Controller('owner')
@UseGuards(JwtAuthGuard, RolesGuard, ApprovedOwnerGuard)
@Roles(UserRole.OWNER)
export class OwnerPropertiesController {
  constructor(private readonly service: PropertiesService) {}

  @Get('properties')
  listProperties(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listOwnerProperties(user.userId);
  }

  @Post('properties')
  createProperty(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePropertyDto) {
    return this.service.createProperty(user.userId, dto);
  }

  @Patch('properties/:id')
  updateProperty(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdatePropertyDto,
  ) {
    return this.service.updateProperty(user.userId, id, dto);
  }

  @Post('properties/:id/submit')
  submitProperty(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.submitProperty(user.userId, id);
  }

  @Put('properties/:id/amenities')
  setAmenities(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: SetAmenitiesDto,
  ) {
    return this.service.setAmenities(user.userId, id, dto.amenityIds);
  }

  @Put('properties/:id/nearby-places')
  setNearbyPlaces(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: SetNearbyPlacesDto,
  ) {
    return this.service.setNearbyPlaces(user.userId, id, dto.places);
  }

  @Put('properties/:id/faqs')
  setFaqs(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: SetPropertyFaqsDto,
  ) {
    return this.service.setFaqs(user.userId, id, dto.faqs);
  }

  @Put('rooms/:roomId/amenities')
  setRoomAmenities(
    @CurrentUser() user: AuthenticatedUser,
    @Param('roomId') roomId: string,
    @Body() dto: SetAmenitiesDto,
  ) {
    return this.service.setRoomAmenities(user.userId, roomId, dto.amenityIds);
  }

  @Post('properties/:id/rooms')
  createRoom(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') propertyId: string,
    @Body() dto: CreateRoomDto,
  ) {
    return this.service.createRoom(user.userId, propertyId, dto);
  }

  @Patch('rooms/:roomId')
  updateRoom(
    @CurrentUser() user: AuthenticatedUser,
    @Param('roomId') roomId: string,
    @Body() dto: UpdateRoomDto,
  ) {
    return this.service.updateRoom(user.userId, roomId, dto);
  }

  @Put('rooms/:roomId/rate-plans')
  setRatePlans(
    @CurrentUser() user: AuthenticatedUser,
    @Param('roomId') roomId: string,
    @Body() dto: SetRatePlansDto,
  ) {
    return this.service.setRatePlans(user.userId, roomId, dto.plans);
  }

  @Post('rooms/:roomId/blocks')
  createBlock(
    @CurrentUser() user: AuthenticatedUser,
    @Param('roomId') roomId: string,
    @Body() dto: CreateRoomBlockDto,
  ) {
    return this.service.createBlock(user.userId, roomId, dto);
  }

  @Delete('blocks/:blockId')
  deleteBlock(@CurrentUser() user: AuthenticatedUser, @Param('blockId') blockId: string) {
    return this.service.deleteBlock(user.userId, blockId);
  }

  @Post('properties/:id/photos')
  addPropertyPhoto(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') propertyId: string,
    @Body() dto: AttachPhotoDto,
  ) {
    return this.service.addPropertyPhoto(user.userId, propertyId, dto);
  }

  @Post('rooms/:roomId/photos')
  addRoomPhoto(
    @CurrentUser() user: AuthenticatedUser,
    @Param('roomId') roomId: string,
    @Body() dto: AttachPhotoDto,
  ) {
    return this.service.addRoomPhoto(user.userId, roomId, dto);
  }

  @Patch('photos/:photoId/cover')
  setCoverPhoto(
    @CurrentUser() user: AuthenticatedUser,
    @Param('photoId') photoId: string,
    @Body() dto: SetCoverPhotoDto,
  ) {
    return this.service.setCoverPhoto(user.userId, photoId, dto.target);
  }
}
