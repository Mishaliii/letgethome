import { Body, Controller, Injectable, Module, Post } from '@nestjs/common';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';

enum CallbackSourceInput {
  HOME_FORM = 'HOME_FORM',
  FOOTER = 'FOOTER',
  CHATBOT = 'CHATBOT',
}

export class CreateCallbackDto {
  @IsString() @MinLength(2) @MaxLength(80) name!: string;
  @IsString() @MinLength(7) @MaxLength(20) phone!: string;
  @IsOptional() @IsString() @MaxLength(60) city?: string;
  @IsOptional() @IsString() @MaxLength(200) topic?: string;
  @IsOptional() @IsEnum(CallbackSourceInput) source?: CallbackSourceInput;
}

@Injectable()
export class CallbacksService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateCallbackDto) {
    return this.prisma.client.callback.create({
      data: {
        name: dto.name.trim(),
        phone: dto.phone.trim(),
        city: dto.city?.trim() || null,
        topic: dto.topic?.trim() || null,
        source: dto.source ?? 'HOME_FORM',
        status: 'NEW',
      },
      select: { id: true, status: true, createdAt: true },
    });
  }
}

@Controller('callbacks')
export class CallbacksController {
  constructor(private readonly service: CallbacksService) {}

  @Post()
  create(@Body() dto: CreateCallbackDto) {
    return this.service.create(dto);
  }
}

@Module({
  controllers: [CallbacksController],
  providers: [CallbacksService],
})
export class CallbacksModule {}
