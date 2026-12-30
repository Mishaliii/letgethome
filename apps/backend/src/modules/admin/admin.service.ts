import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { sanitizePlainText } from '../../common/plain-text.util.js';
import { AuditService } from '../audit/audit.service.js';
import { AdminRepository } from './admin.repository.js';
import type { RequestDocumentsDto } from './dto/admin.dto.js';

@Injectable()
export class AdminService {
  constructor(
    private readonly repo: AdminRepository,
    private readonly audit: AuditService,
    private readonly events: EventEmitter2,
  ) {}

  async approveOwner(adminUserId: string, ownerId: string) {
    const owner = await this.repo.findOwnerById(ownerId);
    if (!owner) throw new NotFoundException('Owner not found');
    const updated = await this.repo.approveOwner(ownerId, adminUserId);
    await this.audit.record({ actorId: adminUserId, action: 'OWNER_APPROVED', entityType: 'OwnerProfile', entityId: ownerId });
    this.events.emit('owner.approved', { ownerId });
    return updated;
  }

  async rejectOwner(adminUserId: string, ownerId: string, reason: string) {
    const owner = await this.repo.findOwnerById(ownerId);
    if (!owner) throw new NotFoundException('Owner not found');
    const cleanReason = sanitizePlainText(reason).slice(0, 500);
    if (cleanReason.length < 3) throw new BadRequestException('A valid rejection reason is required');
    const updated = await this.repo.rejectOwner(ownerId, cleanReason);
    await this.audit.record({ actorId: adminUserId, action: 'OWNER_REJECTED', entityType: 'OwnerProfile', entityId: ownerId, metadata: { reason: cleanReason } });
    this.events.emit('owner.rejected', { ownerId, reason: cleanReason });
    return updated;
  }

  async requestOwnerDocuments(adminUserId: string, ownerId: string, dto: RequestDocumentsDto) {
    const owner = await this.repo.findOwnerById(ownerId);
    if (!owner) throw new NotFoundException('Owner not found');
    const docTypes = (dto.documentTypes ?? []).map((t) => sanitizePlainText(t)).filter(Boolean);
    const cleanReason = sanitizePlainText(dto.reason).slice(0, 420);
    if (cleanReason.length < 3) throw new BadRequestException('Reason is required when requesting more documents');
    const note = docTypes.length > 0 ? `Documents needed (${docTypes.join(', ')}): ${cleanReason}` : `Documents needed: ${cleanReason}`;
    const updated = await this.repo.requestOwnerDocuments(ownerId, note);
    await this.audit.record({
      actorId: adminUserId,
      action: 'OWNER_DOCS_REQUESTED',
      entityType: 'OwnerProfile',
      entityId: ownerId,
      metadata: { reason: cleanReason, documentTypes: docTypes },
    });
    this.events.emit('owner.docs_requested', { ownerId, reason: note });
    return updated;
  }

  async approveProperty(adminUserId: string, propertyId: string) {
    const prop = await this.repo.findPropertyById(propertyId);
    if (!prop) throw new NotFoundException('Property not found');
    const updated = await this.repo.approveProperty(propertyId);
    await this.audit.record({ actorId: adminUserId, action: 'PROPERTY_APPROVED', entityType: 'Property', entityId: propertyId });
    return updated;
  }

  async rejectProperty(adminUserId: string, propertyId: string, reason: string) {
    return this.returnPropertyForEdits(adminUserId, propertyId, reason, 'PROPERTY_REJECTED');
  }

  async requestPropertyChanges(adminUserId: string, propertyId: string, reason: string) {
    return this.returnPropertyForEdits(adminUserId, propertyId, reason, 'PROPERTY_CHANGES_REQUESTED');
  }

  private async returnPropertyForEdits(
    adminUserId: string,
    propertyId: string,
    reason: string,
    action: 'PROPERTY_REJECTED' | 'PROPERTY_CHANGES_REQUESTED',
  ) {
    const prop = await this.repo.findPropertyById(propertyId);
    if (!prop) throw new NotFoundException('Property not found');
    const cleanReason = sanitizePlainText(reason).slice(0, 500);
    if (cleanReason.length < 3) throw new BadRequestException('A reason is required to request property changes');
    const updated = await this.repo.rejectProperty(propertyId, cleanReason);
    await this.audit.record({ actorId: adminUserId, action, entityType: 'Property', entityId: propertyId, metadata: { reason: cleanReason } });
    return updated;
  }

  async verifyDocument(adminUserId: string, documentId: string, status: 'VERIFIED' | 'REJECTED') {
    const doc = await this.repo.findDocumentById(documentId);
    if (!doc) throw new NotFoundException('Document not found');
    const updated = await this.repo.updateDocumentStatus(documentId, status);
    await this.audit.record({ actorId: adminUserId, action: `DOCUMENT_${status}`, entityType: 'Document', entityId: documentId });
    return updated;
  }

  async verifyProperty(adminUserId: string, propertyId: string, verified: boolean) {
    const prop = await this.repo.findPropertyById(propertyId);
    if (!prop) throw new NotFoundException('Property not found');
    if (verified && !prop.documents.some((d) => d.status === 'VERIFIED')) {
      throw new BadRequestException('At least one VERIFIED document is required before verifying a property');
    }
    const updated = await this.repo.setPropertyVerified(propertyId, verified);
    await this.audit.record({ actorId: adminUserId, action: 'PROPERTY_VERIFIED_UPDATED', entityType: 'Property', entityId: propertyId, metadata: { verified } });
    return updated;
  }

  async setStarClass(adminUserId: string, propertyId: string, starClass: number | null | undefined, confirmed: boolean) {
    const prop = await this.repo.findPropertyById(propertyId);
    if (!prop) throw new NotFoundException('Property not found');
    const updated = await this.repo.setPropertyStarClass(propertyId, starClass, confirmed);
    await this.audit.record({
      actorId: adminUserId,
      action: 'PROPERTY_STAR_CLASS_UPDATED',
      entityType: 'Property',
      entityId: propertyId,
      metadata: { starClass: updated.starClass, confirmed },
    });
    return updated;
  }

  async setGooglePlace(
    adminUserId: string,
    propertyId: string,
    googlePlaceId: string | null | undefined,
    confirmed: boolean,
  ) {
    const prop = await this.repo.findPropertyById(propertyId);
    if (!prop) throw new NotFoundException('Property not found');
    const sanitized =
      googlePlaceId === undefined
        ? undefined
        : googlePlaceId
          ? sanitizePlainText(googlePlaceId).slice(0, 160) || null
          : null;
    const effectiveId = sanitized !== undefined ? sanitized : prop.googlePlaceId;
    const effectiveConfirmed = Boolean(confirmed && effectiveId);
    const updated = await this.repo.setPropertyGooglePlace(propertyId, sanitized, effectiveConfirmed);
    await this.audit.record({
      actorId: adminUserId,
      action: 'PROPERTY_GOOGLE_PLACE_UPDATED',
      entityType: 'Property',
      entityId: propertyId,
      metadata: { googlePlaceId: updated.googlePlaceId, confirmed: updated.googlePlaceIdConfirmed },
    });
    return updated;
  }
}
