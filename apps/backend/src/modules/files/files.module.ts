import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { FilesController } from './files.controller.js';
import { LocalStorageProvider } from './local-storage.service.js';
import { STORAGE_PROVIDER } from './storage.interface.js';

@Module({
  imports: [AuthModule],
  controllers: [FilesController],
  providers: [
    {
      provide: STORAGE_PROVIDER,
      useClass: LocalStorageProvider,
    },
  ],
  exports: [STORAGE_PROVIDER],
})
export class FilesModule {}
