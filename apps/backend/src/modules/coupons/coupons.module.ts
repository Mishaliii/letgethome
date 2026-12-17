import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class CouponsService {
  constructor(private readonly prisma: PrismaService) {}

  findActive() {
    const now = new Date();
    return this.prisma.client.coupon.findMany({
      where: {
        isActive: true,
        validFrom: { lte: now },
        validTo: { gte: now },
      },
      orderBy: { validTo: 'asc' },
      take: 6,
      select: {
        id: true,
        code: true,
        discountType: true,
        value: true,
        maxDiscountPaise: true,
        minBookingPaise: true,
        validTo: true,
      },
    });
  }
}

@Controller('coupons')
export class CouponsController {
  constructor(private readonly service: CouponsService) {}

  @Get('active')
  getActive() {
    return this.service.findActive();
  }
}

@Module({
  controllers: [CouponsController],
  providers: [CouponsService],
})
export class CouponsModule {}
