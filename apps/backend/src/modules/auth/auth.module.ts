import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { ConsoleMailerProvider } from './console-mailer.service.js';
import { ApprovedOwnerGuard } from './guards/approved-owner.guard.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { MAILER_PROVIDER } from './mailer.interface.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthRepository,
    AuthService,
    JwtAuthGuard,
    RolesGuard,
    ApprovedOwnerGuard,
    {
      provide: MAILER_PROVIDER,
      useClass: ConsoleMailerProvider,
    },
  ],
  exports: [AuthService, AuthRepository, JwtAuthGuard, RolesGuard, ApprovedOwnerGuard, MAILER_PROVIDER],
})
export class AuthModule {}
