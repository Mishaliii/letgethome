import { Module } from '@nestjs/common';
import { AuthLockoutService } from './auth-lockout.service.js';
import { AuthPasswordService } from './auth-password.service.js';
import { AuthSecurityRepository } from './auth-security.repository.js';
import { AuthController } from './auth.controller.js';
import { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { ConsoleMailerProvider } from './console-mailer.service.js';
import { ApprovedOwnerGuard } from './guards/approved-owner.guard.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { MAILER_PROVIDER } from './mailer.interface.js';
import { SmtpMailerProvider } from './smtp-mailer.service.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthRepository,
    AuthSecurityRepository,
    AuthLockoutService,
    AuthService,
    AuthPasswordService,
    JwtAuthGuard,
    RolesGuard,
    ApprovedOwnerGuard,
    ConsoleMailerProvider,
    {
      provide: MAILER_PROVIDER,
      useFactory: (consoleMailer: ConsoleMailerProvider) => {
        if (process.env.SMTP_HOST?.trim()) {
          return new SmtpMailerProvider();
        }
        return consoleMailer;
      },
      inject: [ConsoleMailerProvider],
    },
  ],
  exports: [
    AuthService,
    AuthPasswordService,
    AuthRepository,
    JwtAuthGuard,
    RolesGuard,
    ApprovedOwnerGuard,
    MAILER_PROVIDER,
  ],
})
export class AuthModule {}
