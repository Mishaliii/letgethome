import { Logger, Module, type OnModuleInit } from '@nestjs/common';
import { AdminAuthService } from './admin-auth.service.js';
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
import { MAILER_PROVIDER, resolveActiveMailerKind } from './mailer.interface.js';
import { ResendMailerProvider } from './resend-mailer.service.js';
import { SmtpMailerProvider } from './smtp-mailer.service.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthRepository,
    AuthSecurityRepository,
    AuthLockoutService,
    AuthService,
    AuthPasswordService,
    AdminAuthService,
    JwtAuthGuard,
    RolesGuard,
    ApprovedOwnerGuard,
    ConsoleMailerProvider,
    {
      provide: MAILER_PROVIDER,
      useFactory: (consoleMailer: ConsoleMailerProvider) => {
        const kind = resolveActiveMailerKind();
        if (kind === 'resend') {
          return new ResendMailerProvider();
        }
        if (kind === 'smtp') {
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
    AuthLockoutService,
    AdminAuthService,
    AuthRepository,
    JwtAuthGuard,
    RolesGuard,
    ApprovedOwnerGuard,
    MAILER_PROVIDER,
  ],
})
export class AuthModule implements OnModuleInit {
  private readonly logger = new Logger(AuthModule.name);

  onModuleInit(): void {
    this.logger.log(`Active mail provider: ${resolveActiveMailerKind()}`);
    if (process.env.ADMIN_REQUIRE_OTP?.trim().toLowerCase() === 'false') {
      this.logger.warn('SECURITY WARNING: ADMIN_REQUIRE_OTP is false — admin password-only login is enabled!');
    }
  }
}
