export function sanitizeRedirectPath(
  raw: string | null | undefined,
  fallback = '/',
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return fallback;
  if (trimmed.includes('\\') || /[\u0000-\u001f\u007f]/.test(trimmed)) return fallback;
  if (/^\/signin(?:[/?#]|$)/i.test(trimmed)) return fallback;
  return trimmed;
}
