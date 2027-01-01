import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { OwnerStatus, UserProfileResponse, UserRole } from '@letgethome/types';

export const ACCESS_TOKEN_TTL = '15m';
export const ADMIN_CHALLENGE_TTL = '5m';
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

export function signAdminChallengeToken(user: { id: string; email: string }): string {
  return jwt.sign(
    { sub: user.id, email: user.email, purpose: 'ADMIN_2FA' },
    getJwtSecret(),
    { expiresIn: ADMIN_CHALLENGE_TTL },
  );
}

export function verifyAdminChallengeToken(token: string): { sub: string; email: string } | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as {
      sub?: string;
      email?: string;
      purpose?: string;
    };
    if (decoded.purpose !== 'ADMIN_2FA' || !decoded.sub || !decoded.email) {
      return null;
    }
    return { sub: decoded.sub, email: decoded.email };
  } catch {
    return null;
  }
}

export interface AuthUserShape {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  referralCode?: string;
  passwordHash?: string | null;
  mustChangePassword?: boolean;
  emailVerifiedAt?: Date | null;
  role: string;
  isDemo?: boolean;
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
    isDemo: Boolean(user.isDemo),
    ...(user.ownerProfile ? { ownerStatus: user.ownerProfile.status as OwnerStatus } : {}),
    hasPassword,
    needsPasswordSetup: !hasPassword,
    mustChangePassword: Boolean(user.mustChangePassword),
    emailVerified: Boolean(user.emailVerifiedAt),
  };
}
