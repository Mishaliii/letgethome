import { Body, Controller, Get, HttpCode, Injectable, Module, Post, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { RatePlanType, UserRole, type CouponValidationResponse } from '@letgethome/types';
import { PublicCache } from '../../common/public-cache.interceptor.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { evaluateCoupon } from './coupons.helpers.js';

export class ValidateCouponDto {
  @IsString() @MinLength(2) @MaxLength(40) code!: string;
  @Type(() => Number) @IsInt() @Min(0) baseAmountPaise!: number;
  @IsEnum(RatePlanType) bookingType!: RatePlanType;
}

export class CreateCouponDto {
  @IsString() @MinLength(2) @MaxLength(40) code!: string;
  @IsEnum(['PERCENT', 'FLAT_PAISE']) discountType!: 'PERCENT' | 'FLAT_PAISE';
  @Type(() => Number) @IsInt() @Min(1) value!: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) maxDiscountPaise?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) minBookingPaise?: number;
  @IsOptional() @IsEnum(RatePlanType) applicableType?: RatePlanType;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) maxUses?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) perUserLimit?: number;
  @IsDateString() validFrom!: string;
  @IsDateString() validTo!: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

@Injectable()
export class CouponsService {
  constructor(private readonly prisma: PrismaService) {}

  findActive() {
    const now = new Date();
    return this.prisma.client.coupon.findMany({
      where: { isActive: true, validFrom: { lte: now }, validTo: { gte: now } },
      orderBy: { validTo: 'asc' },
      take: 6,
      select: {
        id: true,
        code: true,
        discountType: true,
        value: true,
        maxDiscountPaise: true,
        minBookingPaise: true,
        applicableType: true,
        validTo: true,
      },
    });
  }

  async validate(userId: string, dto: ValidateCouponDto): Promise<CouponValidationResponse> {
    const code = dto.code.trim().toUpperCase();
    const coupon = await this.prisma.client.coupon.findUnique({ where: { code } });
    const userUses = coupon
      ? await this.prisma.client.couponRedemption.count({ where: { couponId: coupon.id, userId } })
      : 0;
    return evaluateCoupon(coupon, code, dto.baseAmountPaise, dto.bookingType, userUses);
  }

  createCoupon(dto: CreateCouponDto) {
    return this.prisma.client.coupon.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        discountType: dto.discountType,
        value: dto.value,
        maxDiscountPaise: dto.maxDiscountPaise ?? null,
        minBookingPaise: dto.minBookingPaise ?? 0,
        applicableType: dto.applicableType ?? null,
        maxUses: dto.maxUses ?? null,
        perUserLimit: dto.perUserLimit ?? 1,
        validFrom: new Date(dto.validFrom),
        validTo: new Date(dto.validTo),
        isActive: dto.isActive ?? true,
      },
    });
  }
}

@Controller()
export class CouponsController {
  constructor(private readonly service: CouponsService) {}

  @Get('coupons/active')
  @PublicCache()
  getActive() {
    return this.service.findActive();
  }

  @Post('coupons/validate')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GUEST)
  validate(@CurrentUser() user: AuthenticatedUser, @Body() dto: ValidateCouponDto) {
    return this.service.validate(user.userId, dto);
  }

  @Post('admin/coupons')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  create(@Body() dto: CreateCouponDto) {
    return this.service.createCoupon(dto);
  }
}

@Module({
  imports: [AuthModule],
  controllers: [CouponsController],
  providers: [CouponsService],
})
export class CouponsModule {}
