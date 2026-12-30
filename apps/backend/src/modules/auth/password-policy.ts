import { BadRequestException } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import {
  getMinPasswordLengthForRole,
  PASSWORD_POLICY,
  UserRole,
} from '@letgethome/types';
import { COMMON_PASSWORDS } from './common-passwords.js';

const ARGON2_OPTS = {
  algorithm: 2, // Algorithm.Argon2id
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

let cachedDummyHash: string | null = null;

export async function hashPassword(plain: string): Promise<string> {
  return hash(plain, ARGON2_OPTS);
}

export async function verifyPassword(encodedHash: string, plain: string): Promise<boolean> {
  try {
    return await verify(encodedHash, plain);
  } catch {
    return false;
  }
}

export async function verifyDummyPassword(plain: string): Promise<void> {
  if (!cachedDummyHash) {
    cachedDummyHash = await hashPassword('Dummy-Constant-Time-Secret-99');
  }
  await verifyPassword(cachedDummyHash, plain);
}

export function getMinPasswordLength(role?: UserRole | string | null): number {
  return getMinPasswordLengthForRole(role);
}

export function validatePasswordPolicy(
  password: string,
  context: { role?: UserRole | string | null; email?: string | null; name?: string | null },
): void {
  const minLen = getMinPasswordLength(context.role);
  if (password.length < minLen || password.length > PASSWORD_POLICY.MAX_LENGTH) {
    throw new BadRequestException(
      `Password must be between ${minLen} and ${PASSWORD_POLICY.MAX_LENGTH} characters`,
    );
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new BadRequestException(
      'Password must contain at least one letter and one number',
    );
  }
  const normalized = password.trim().toLowerCase();
  const email = context.email?.trim().toLowerCase();
  const localPart = email ? email.split('@')[0] : undefined;
  const name = context.name?.trim().toLowerCase();

  if (email && normalized === email) {
    throw new BadRequestException('Password cannot be the same as your email');
  }
  if (localPart && localPart.length >= 3 && normalized === localPart) {
    throw new BadRequestException('Password cannot match your email username');
  }
  if (name && name.length >= 2 && normalized === name) {
    throw new BadRequestException('Password cannot be the same as your name');
  }
  if (COMMON_PASSWORDS.has(normalized)) {
    throw new BadRequestException('Password is too common. Choose a stronger password');
  }
}
