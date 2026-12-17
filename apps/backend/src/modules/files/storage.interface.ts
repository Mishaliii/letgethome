export const STORAGE_PROVIDER = Symbol('STORAGE_PROVIDER');

export interface UploadFileInput {
  buffer: Buffer;
  mimeType: string;
  originalName: string;
  folder: string;
}

export interface StorageProvider {
  upload(input: UploadFileInput): Promise<{ storageKey: string; url: string }>;
}
