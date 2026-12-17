import { Injectable } from '@nestjs/common';
import { AuditRepository, type AuditEntryInput } from './audit.repository.js';

@Injectable()
export class AuditService {
  constructor(private readonly auditRepo: AuditRepository) {}

  record(entry: AuditEntryInput) {
    return this.auditRepo.create(entry);
  }
}
