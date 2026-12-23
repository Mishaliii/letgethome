import {
  BadRequestException,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { UserRole, type UploadedFileResponse } from '@letgethome/types';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { STORAGE_PROVIDER, type StorageProvider } from './storage.interface.js';

const SAFE_FOLDERS = new Set(['stays', 'docs']);
const SAFE_FILE_REGEX = /^[a-zA-Z0-9._-]+$/;

@Controller('files')
export class FilesController {
  constructor(@Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider) {}

  @Post('upload')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  uploadFile(
    @UploadedFile() file?: Express.Multer.File,
    @Query('folder') folder?: string,
  ): Promise<UploadedFileResponse> {
    if (!file) {
      throw new BadRequestException('Image file is required');
    }
    const targetFolder = folder === 'docs' ? 'docs' : 'stays';
    return this.storage.upload({
      buffer: file.buffer,
      mimeType: file.mimetype,
      originalName: file.originalname,
      folder: targetFolder,
    });
  }

  @Get('local/:folder/:filename')
  async serveLocal(
    @Param('folder') folder: string,
    @Param('filename') filename: string,
    @Res() res: Response,
  ): Promise<void> {
    if (!SAFE_FOLDERS.has(folder) || !SAFE_FILE_REGEX.test(filename)) {
      throw new NotFoundException('File not found');
    }
    const baseDir = path.resolve(process.cwd(), process.env.LOCAL_STORAGE_DIR ?? './uploads');
    const filePath = path.join(baseDir, folder, filename);
    try {
      await fs.access(filePath);
    } catch {
      throw new NotFoundException('File not found');
    }
    res.sendFile(filePath);
  }
}
