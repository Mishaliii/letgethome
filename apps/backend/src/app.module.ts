import { Controller, Get, Module } from '@nestjs/common';
import type { HealthResponse } from '@letgethome/types';
import { PrismaService } from './prisma/prisma.service.js';

@Controller('health')
export class HealthController {
  @Get()
  getHealth(): HealthResponse {
    return { status: 'ok', service: 'letgethome-backend' };
  }
}

@Module({
  controllers: [HealthController],
  providers: [PrismaService],
  exports: [PrismaService],
})
export class AppModule {}
