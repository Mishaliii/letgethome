import { API_BASE } from './api-client';

/** Fetches a private authenticated document URL with a Bearer token and opens it via a temporary Blob URL. */
export async function openProtectedFile(url: string, accessToken: string): Promise<void> {
  const target = url.startsWith('/api/v1') ? url : `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
  const res = await fetch(target, {
    headers: { Authorization: `Bearer ${accessToken}` },
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error(`Unable to open protected document (HTTP ${res.status})`);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  window.open(objectUrl, '_blank', 'noopener,noreferrer');
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}
