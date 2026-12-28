import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  type RawBodyRequest,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsUUID } from 'class-validator';
import type { Request } from 'express';
import { UserRole } from '@letgethome/types';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { PaymentsService } from './payments.service.js';

export class CreatePaymentOrderDto {
  @IsUUID()
  bookingId!: string;
}

@Controller('payments')
export class PaymentsController {
  constructor(private readonly service: PaymentsService) {}

  @Get('config')
  getConfig() {
    return this.service.getConfig();
  }

  @Post('orders')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GUEST)
  createOrder(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePaymentOrderDto) {
    return this.service.createOrder(user.userId, dto.bookingId);
  }

  @Get('mock/success/:orderId')
  completeMock(@Param('orderId') orderId: string) {
    return this.service.completeMockPayment(orderId);
  }

  @Post('webhook')
  @HttpCode(200)
  webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-razorpay-signature') signature?: string,
    @Headers('x-razorpay-event-id') eventId?: string,
  ) {
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}), 'utf8');
    if (!signature) {
      throw new BadRequestException('Missing x-razorpay-signature header');
    }
    return this.service.handleWebhook(rawBody, signature, eventId);
  }
}
