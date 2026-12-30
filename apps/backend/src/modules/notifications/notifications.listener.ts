import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationsRepository } from './notifications.repository.js';
import { NotificationsService } from './notifications.service.js';

@Injectable()
export class NotificationsListener {
  constructor(
    private readonly repo: NotificationsRepository,
    private readonly notifications: NotificationsService,
  ) {}

  @OnEvent('booking.confirmed')
  async handleBookingConfirmed(payload: { bookingId: string; referenceCode: string; baseAmountPaise: number }) {
    const ctx = await this.repo.findBookingContext(payload.bookingId);
    if (!ctx) return;

    const propertyName = ctx.room.property.name;
    const ownerEmail = ctx.room.property.owner.user.email;
    const guestEmail = ctx.guest.email;
    const adminEmail = this.notifications.getAdminAlertEmail();

    await Promise.all([
      this.notifications.enqueueTemplateEmail(guestEmail, 'BOOKING_CONFIRMED_GUEST', {
        referenceCode: ctx.referenceCode,
        propertyName,
        totalAmountPaise: ctx.totalAmountPaise,
      }),
      this.notifications.enqueueTemplateEmail(ownerEmail, 'BOOKING_CONFIRMED_OWNER', {
        referenceCode: ctx.referenceCode,
        propertyName,
        baseAmountPaise: ctx.baseAmountPaise,
      }),
      this.notifications.enqueueTemplateEmail(adminEmail, 'BOOKING_CONFIRMED_ADMIN', {
        referenceCode: ctx.referenceCode,
        propertyName,
        totalAmountPaise: ctx.totalAmountPaise,
      }),
    ]);
  }

  @OnEvent('booking.cancelled')
  async handleBookingCancelled(payload: {
    bookingId: string;
    referenceCode: string;
    guestId: string;
    refundPaise: number;
    refundTo: string;
  }) {
    const guest = await this.repo.findUserById(payload.guestId);
    if (!guest) return;

    await this.notifications.enqueueTemplateEmail(guest.email, 'BOOKING_CANCELLED', {
      referenceCode: payload.referenceCode,
    });

    if (payload.refundPaise > 0) {
      await this.notifications.enqueueTemplateEmail(guest.email, 'REFUND_ISSUED', {
        referenceCode: payload.referenceCode,
        refundPaise: payload.refundPaise,
        refundTo: payload.refundTo,
      });
    }
  }

  @OnEvent('owner.approved')
  async handleOwnerApproved(payload: { ownerId: string }) {
    const owner = await this.repo.findOwnerById(payload.ownerId);
    if (!owner) return;
    await this.notifications.enqueueTemplateEmail(owner.user.email, 'OWNER_APPROVED', {
      ownerName: owner.user.name,
    });
  }

  @OnEvent('owner.rejected')
  async handleOwnerRejected(payload: { ownerId: string; reason: string }) {
    const owner = await this.repo.findOwnerById(payload.ownerId);
    if (!owner) return;
    await this.notifications.enqueueTemplateEmail(owner.user.email, 'OWNER_REJECTED', {
      ownerName: owner.user.name,
      reason: payload.reason,
    });
  }

  @OnEvent('owner.docs_requested')
  async handleOwnerDocsRequested(payload: { ownerId: string; reason: string }) {
    const owner = await this.repo.findOwnerById(payload.ownerId);
    if (!owner) return;
    await this.notifications.enqueueTemplateEmail(owner.user.email, 'OWNER_DOCS_REQUESTED', {
      ownerName: owner.user.name,
      reason: payload.reason,
    });
  }

  @OnEvent('auth.owner_signed_up')
  async handleOwnerSignedUp(payload: {
    userId: string;
    name: string;
    email: string;
    phone?: string | null;
    businessName: string;
  }) {
    await this.notifications.enqueueTemplateEmail(
      this.notifications.getAdminAlertEmail(),
      'OWNER_SIGNUP_ADMIN',
      {
        ownerName: payload.name,
        email: payload.email,
        phone: payload.phone ?? 'Not provided',
        businessName: payload.businessName,
      },
    );
  }

  @OnEvent('gift_card.activated')
  async handleGiftCardActivated(payload: {
    recipientEmail: string;
    code: string;
    amountPaise: number;
    expiresAt: string;
  }) {
    await this.notifications.enqueueTemplateEmail(payload.recipientEmail, 'GIFT_CARD_RECEIVED', payload);
  }

  @OnEvent('callback.created')
  async handleCallbackCreated(payload: {
    name: string;
    phone: string;
    preferredTime: string | null;
    city: string | null;
    topic: string | null;
  }) {
    await this.notifications.enqueueTemplateEmail(
      this.notifications.getAdminAlertEmail(),
      'CALLBACK_RECEIVED_ADMIN',
      payload,
    );
  }
}
