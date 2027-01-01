import type {
  AdminEmailChangeRequestResponse,
  AdminTeamMemberItem,
  AdminUnlockLoginResponse,
  AuthResponse,
  CreateAdminTeamResponse,
} from '@letgethome/types';
import { apiFetch } from './api-client';

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}

export function fetchAdminTeam(token: string) {
  return apiFetch<AdminTeamMemberItem[]>('/admin/team', { headers: authHeaders(token) });
}

export function createAdminTeamMember(
  input: { name: string; email: string },
  token: string,
) {
  return apiFetch<CreateAdminTeamResponse>('/admin/team', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(input),
  });
}

export function setAdminTeamMemberStatus(
  id: string,
  isActive: boolean,
  reason: string | undefined,
  token: string,
) {
  return apiFetch(`/admin/team/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ isActive, ...(reason ? { reason } : {}) }),
  });
}

export function requestAdminEmailChange(
  input: { newEmail: string; currentPassword: string; clientRequestId?: string },
  token: string,
) {
  return apiFetch<AdminEmailChangeRequestResponse>('/admin/team/email-change/request', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(input),
  });
}

export function confirmAdminEmailChange(
  input: { newEmail: string; code: string },
  token: string,
) {
  return apiFetch<AuthResponse>('/admin/team/email-change/confirm', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(input),
  });
}

export function unlockAdminUserLogin(userId: string, token: string) {
  return apiFetch<AdminUnlockLoginResponse>(`/admin/users/${encodeURIComponent(userId)}/unlock-login`, {
    method: 'POST',
    headers: authHeaders(token),
  });
}
