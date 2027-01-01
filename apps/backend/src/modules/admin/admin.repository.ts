import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class AdminRepository {
  constructor(private readonly prisma: PrismaService) {}

  findOwnerById(id: string) {
    return this.prisma.client.ownerProfile.findUnique({ where: { id } });
  }

  approveOwner(id: string, adminUserId: string) {
    return this.prisma.client.ownerProfile.update({
      where: { id },
      data: {
        status: 'APPROVED',
        rejectionReason: null,
        approvedBy: adminUserId,
        approvedAt: new Date(),
      },
    });
  }

  rejectOwner(id: string, reason: string) {
    return this.prisma.client.ownerProfile.update({
      where: { id },
      data: { status: 'REJECTED', rejectionReason: reason },
    });
  }

  requestOwnerDocuments(id: string, note: string) {
    return this.prisma.client.ownerProfile.update({
      where: { id },
      data: { rejectionReason: note },
    });
  }

  reopenOwnerReview(id: string, note: string) {
    return this.prisma.client.ownerProfile.update({
      where: { id },
      data: { status: 'PENDING', rejectionReason: note },
    });
  }

  suspendOwner(id: string, reason: string) {
    return this.prisma.client.ownerProfile.update({
      where: { id },
      data: { status: 'SUSPENDED', rejectionReason: reason },
    });
  }

  reinstateOwner(id: string, adminUserId: string) {
    return this.prisma.client.ownerProfile.update({
      where: { id },
      data: {
        status: 'APPROVED',
        rejectionReason: null,
        approvedBy: adminUserId,
        approvedAt: new Date(),
      },
    });
  }

  findPropertyById(id: string) {
    return this.prisma.client.property.findUnique({
      where: { id },
      include: { documents: true },
    });
  }

  approveProperty(id: string) {
    return this.prisma.client.property.update({
      where: { id },
      data: { status: 'ACTIVE', rejectionReason: null },
    });
  }

  rejectProperty(id: string, reason: string) {
    return this.prisma.client.property.update({
      where: { id },
      data: { status: 'DRAFT', verified: false, rejectionReason: reason },
    });
  }

  setPropertyVerified(id: string, verified: boolean) {
    return this.prisma.client.property.update({
      where: { id },
      data: { verified },
    });
  }

  setPropertyStarClass(id: string, starClass: number | null | undefined, confirmed: boolean) {
    return this.prisma.client.property.update({
      where: { id },
      data: {
        ...(starClass !== undefined ? { starClass } : {}),
        starClassConfirmed: confirmed,
      },
    });
  }

  setPropertyGooglePlace(id: string, googlePlaceId: string | null | undefined, confirmed: boolean) {
    return this.prisma.client.property.update({
      where: { id },
      data: {
        ...(googlePlaceId !== undefined ? { googlePlaceId } : {}),
        googlePlaceIdConfirmed: confirmed,
      },
    });
  }

  findDocumentById(id: string) {
    return this.prisma.client.document.findUnique({ where: { id } });
  }

  updateDocumentStatus(id: string, status: 'VERIFIED' | 'REJECTED') {
    return this.prisma.client.document.update({ where: { id }, data: { status } });
  }
}
