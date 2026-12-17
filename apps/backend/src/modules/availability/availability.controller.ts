import { Controller, Get, Param, Query } from '@nestjs/common';
import { AvailabilityService } from './availability.service.js';
import { AvailabilityQueryDto } from './dto/availability.dto.js';

@Controller('properties')
export class AvailabilityController {
  constructor(private readonly service: AvailabilityService) {}

  @Get(':slugOrId/availability')
  getAvailability(@Param('slugOrId') slugOrId: string, @Query() query: AvailabilityQueryDto) {
    return this.service.getPropertyAvailability(slugOrId, query);
  }
}
