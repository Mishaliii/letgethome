import { Global, Module } from '@nestjs/common';
import { DbRateLimitService } from '../common/db-rate-limit.service.js';
import { PrismaService } from './prisma.service.js';

@Global()
@Module({
  providers: [PrismaService, DbRateLimitService],
  exports: [PrismaService, DbRateLimitService],
})
export class PrismaModule {}
