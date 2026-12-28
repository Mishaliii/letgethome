import { UserRole } from '@letgethome/types';

function roleArticleLabel(role: UserRole | string): string {
  if (role === UserRole.OWNER) return 'an owner';
  if (role === UserRole.ADMIN) return 'an admin';
  return 'a user';
}

function roleTabLabel(role: UserRole | string): string {
  if (role === UserRole.OWNER) return 'Owner';
  if (role === UserRole.ADMIN) return 'Admin';
  return 'User';
}

export function buildCrossRoleSignupMessage(
  existingRole: UserRole | string,
  requestedRole: UserRole | string,
): string {
  return `This email is already registered as ${roleArticleLabel(existingRole)} account. Use a different email to register as ${roleArticleLabel(requestedRole)}.`;
}

export function buildWrongPortalLoginMessage(existingRole: UserRole | string): string {
  if (existingRole === UserRole.ADMIN) {
    return 'This email is registered as an admin account. Use the Admin tab to sign in.';
  }
  return `This email is registered as ${roleArticleLabel(existingRole)} account. Please use the ${roleTabLabel(existingRole)} tab to sign in.`;
}
