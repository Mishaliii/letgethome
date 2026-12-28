export type DetectedFileKind = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';

const EXT_BY_KIND: Record<DetectedFileKind, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

/** Inspects actual file header magic bytes to reject disguised extensions/MIME types. */
export function detectMagicFileType(buffer: Buffer): { mime: DetectedFileKind; ext: string } | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: EXT_BY_KIND['image/jpeg'] };
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: EXT_BY_KIND['image/png'] };
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: EXT_BY_KIND['image/webp'] };
  }
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { mime: 'application/pdf', ext: EXT_BY_KIND['application/pdf'] };
  }
  return null;
}
