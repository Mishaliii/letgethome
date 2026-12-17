import { BadRequestException, Injectable } from '@nestjs/common';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { StorageProvider, UploadFileInput } from './storage.interface.js';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

@Injectable()
export class LocalStorageProvider implements StorageProvider {
  private getBaseDir(): string {
    return path.resolve(process.cwd(), process.env.LOCAL_STORAGE_DIR ?? './uploads');
  }

  async upload(input: UploadFileInput): Promise<{ storageKey: string; url: string }> {
    const ext = ALLOWED_MIME_EXT[input.mimeType];
    if (!ext) {
      throw new BadRequestException('Only JPEG, PNG, and WebP images are allowed');
    }
    if (input.buffer.length === 0 || input.buffer.length > MAX_FILE_BYTES) {
      throw new BadRequestException('File size must be between 1 byte and 5 MB');
    }

    const safeFolder = input.folder.replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = `${crypto.randomUUID()}${ext}`;
    const storageKey = safeFolder ? `${safeFolder}/${fileName}` : fileName;
    const targetPath = path.join(this.getBaseDir(), storageKey);

    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, input.buffer);

    return { storageKey, url: `/uploads/${storageKey}` };
  }
}
