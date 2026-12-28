import {
  BadRequestException,
  Controller,
  ForbiddenException,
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
import { PrismaService } from '../../prisma/prisma.service.js';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { STORAGE_PROVIDER, type StorageProvider } from './storage.interface.js';

const SAFE_FILE_REGEX = /^[a-zA-Z0-9._-]+$/;

@Controller('files')
export class FilesController {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
    private readonly prisma: PrismaService,
  ) {}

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

  private async resolveSafeFile(folder: 'stays' | 'docs', filename: string): Promise<string> {
    if (!SAFE_FILE_REGEX.test(filename) || filename.includes('..')) {
      throw new NotFoundException('File not found');
    }
    const baseDir = path.resolve(process.cwd(), process.env.LOCAL_STORAGE_DIR ?? './uploads');
    const folderDir = path.resolve(baseDir, folder);
    const filePath = path.resolve(folderDir, filename);
    if (!filePath.startsWith(folderDir + path.sep)) {
      throw new NotFoundException('File not found');
    }
    try {
      await fs.access(filePath);
    } catch {
      throw new NotFoundException('File not found');
    }
    return filePath;
  }

  @Get('local/docs/:filename')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  async servePrivateDoc(
    @CurrentUser() user: AuthenticatedUser,
    @Param('filename') filename: string,
    @Res() res: Response,
  ): Promise<void> {
    if (!SAFE_FILE_REGEX.test(filename) || filename.includes('..')) {
      throw new NotFoundException('File not found');
    }
    if (user.role !== UserRole.ADMIN) {
      const storageKey = `docs/${filename}`;
      const doc = await this.prisma.client.document.findFirst({
        where: { storageKey },
        include: { owner: { select: { userId: true } } },
      });
      if (!doc) {
        throw new NotFoundException('Document not found');
      }
      if (doc.owner.userId !== user.userId) {
        throw new ForbiddenException('You do not have access to this document');
      }
    }
    const filePath = await this.resolveSafeFile('docs', filename);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename="${path.basename(filePath)}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(filePath);
  }

  @Get('local/stays/:filename')
  async serveStayPhoto(
    @Param('filename') filename: string,
    @Res() res: Response,
  ): Promise<void> {
    const filePath = await this.resolveSafeFile('stays', filename);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(filePath);
  }
}
