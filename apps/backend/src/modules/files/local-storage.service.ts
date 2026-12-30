import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { detectMagicFileType } from './file-magic.util.js';
import type { StorageProvider, UploadFileInput } from './storage.interface.js';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const READONLY_ERR_CODES = new Set(['EROFS', 'EACCES', 'EPERM']);

@Injectable()
export class LocalStorageProvider implements StorageProvider {
  private readonly logger = new Logger(LocalStorageProvider.name);
  private readonly fsOps = fs;

  getBaseDir(): string {
    return path.resolve(process.cwd(), process.env.LOCAL_STORAGE_DIR ?? './uploads');
  }

  async upload(input: UploadFileInput): Promise<{ storageKey: string; url: string }> {
    const safeFolder = input.folder === 'docs' ? 'docs' : 'stays';
    if (input.buffer.length === 0 || input.buffer.length > MAX_FILE_BYTES) {
      throw new BadRequestException('File size must be between 1 byte and 5 MB');
    }

    const detected = detectMagicFileType(input.buffer);
    const isAllowed =
      detected !== null &&
      (ALLOWED_IMAGE_MIMES.has(detected.mime) || (safeFolder === 'docs' && detected.mime === 'application/pdf'));
    if (!isAllowed || (input.mimeType && input.mimeType !== detected.mime)) {
      throw new BadRequestException(
        safeFolder === 'docs'
          ? 'Only valid JPEG, PNG, WebP, or PDF files matching their content are allowed'
          : 'Only valid JPEG, PNG, or WebP images matching their content are allowed',
      );
    }

    const baseDir = this.getBaseDir();
    const fileName = `${crypto.randomUUID()}${detected.ext}`;
    const storageKey = `${safeFolder}/${fileName}`;
    const targetPath = path.resolve(baseDir, storageKey);
    if (!targetPath.startsWith(baseDir + path.sep)) {
      throw new BadRequestException('Invalid storage path');
    }

    try {
      await this.fsOps.mkdir(path.dirname(targetPath), { recursive: true });
      await this.fsOps.writeFile(targetPath, input.buffer);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code && READONLY_ERR_CODES.has(code)) {
        this.logger.warn(`Local upload blocked (${code}): local storage directory is not writable`);
        throw new ServiceUnavailableException(
          'File uploads are not configured for this environment yet. Contact support or configure cloud storage.',
        );
      }
      throw err;
    }

    return { storageKey, url: `/api/v1/files/local/${storageKey}` };
  }
}
