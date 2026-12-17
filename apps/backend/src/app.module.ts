import { Controller, Get, Module, ServiceUnavailableException } from '@nestjs/common';
import type { HealthResponse } from '@letgethome/types';
import { PrismaService } from './prisma/prisma.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getHealth(): Promise<HealthResponse> {
    try {
      await this.prisma.ping();
      return { status: 'ok', service: 'letgethome-backend', database: 'up' };
    } catch {
      throw new ServiceUnavailableException({
        status: 'error',
        service: 'letgethome-backend',
        database: 'down',
      });
    }
  }
}

@Module({
  controllers: [HealthController],
  providers: [PrismaService],
  exports: [PrismaService],
})
export class AppModule {}
