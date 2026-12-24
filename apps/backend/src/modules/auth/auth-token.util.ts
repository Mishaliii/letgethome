import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { OwnerStatus, UserProfileResponse, UserRole } from '@letgethome/types';

export const ACCESS_TOKEN_TTL = '15m';
export const REFRESH_TOKEN_DAYS = 7;

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is required');
  }
  return secret;
}

export function hashOtpCode(email: string, code: string): string {
  return crypto.createHmac('sha256', getJwtSecret()).update(`${email}:${code}`).digest('hex');
}

export function hashRefreshToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function signUserAccessToken(user: { id: string; email: string; role: UserRole }): string {
  return jwt.sign({ sub: user.id, email: user.email, role: user.role }, getJwtSecret(), {
    expiresIn: ACCESS_TOKEN_TTL,
  });
}

export interface AuthUserShape {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  referralCode?: string;
  passwordHash?: string | null;
  emailVerifiedAt?: Date | null;
  role: string;
  ownerProfile?: { status: string } | null;
}

export function formatUserProfile(user: AuthUserShape): UserProfileResponse {
  const hasPassword = Boolean(user.passwordHash);
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone ?? null,
    ...(user.referralCode ? { referralCode: user.referralCode } : {}),
    role: user.role as UserRole,
    ...(user.ownerProfile ? { ownerStatus: user.ownerProfile.status as OwnerStatus } : {}),
    hasPassword,
    needsPasswordSetup: !hasPassword,
    emailVerified: Boolean(user.emailVerifiedAt),
  };
}
