import { Controller, Get, Module, ServiceUnavailableException } from '@nestjs/common';
import type { HealthResponse } from '@letgethome/types';
import { AuthModule } from './modules/auth/auth.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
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
  imports: [PrismaModule, AuthModule, UsersModule],
  controllers: [HealthController],
})
export class AppModule {}
