import type { NotificationTemplateKey } from '@letgethome/types';

export interface RenderedTemplate {
  subject: string;
  html: string;
  text: string;
}

function formatInr(paise: unknown): string {
  const numeric = typeof paise === 'number' ? paise : Number(paise ?? 0);
  return `₹${(numeric / 100).toFixed(2).replace(/\.00$/, '')}`;
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

function wrapHtml(title: string, body: string): string {
  return `<div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#1f2937"><h2>${title}</h2><p>${body}</p><p style="color:#6b7280;font-size:12px">Let Get Home</p></div>`;
}

export function renderNotificationTemplate(
  template: NotificationTemplateKey,
  data: Record<string, unknown>,
): RenderedTemplate {
  switch (template) {
    case 'OTP': {
      const code = str(data.code);
      const mins = Number(data.expiresInMinutes ?? 10);
      const text = `Your Let Get Home verification code is ${code}. It expires in ${mins} minutes. If you did not request this, ignore this email.`;
      return { subject: `Your Let Get Home code: ${code}`, text, html: wrapHtml('Verification Code', text) };
    }
    case 'BOOKING_CONFIRMED_GUEST': {
      const ref = str(data.referenceCode);
      const property = str(data.propertyName, 'your stay');
      const total = formatInr(data.totalAmountPaise);
      const text = `Booking ${ref} at ${property} is confirmed. Total paid: ${total}.`;
      return { subject: `Booking Confirmed (${ref})`, text, html: wrapHtml('Booking Confirmed', text) };
    }
    case 'BOOKING_CONFIRMED_OWNER': {
      const ref = str(data.referenceCode);
      const property = str(data.propertyName, 'your property');
      const amount = formatInr(data.baseAmountPaise);
      const text = `New confirmed booking ${ref} for ${property}. Base fare: ${amount}.`;
      return { subject: `New Booking Alert (${ref})`, text, html: wrapHtml('New Booking Confirmed', text) };
    }
    case 'BOOKING_CONFIRMED_ADMIN': {
      const ref = str(data.referenceCode);
      const property = str(data.propertyName, 'Property');
      const total = formatInr(data.totalAmountPaise);
      const text = `Admin alert: booking ${ref} at ${property} confirmed (${total}).`;
      return { subject: `[Admin] New Booking ${ref}`, text, html: wrapHtml('New Booking Alert', text) };
    }
    case 'BOOKING_CANCELLED': {
      const ref = str(data.referenceCode);
      const text = `Your booking ${ref} has been cancelled.`;
      return { subject: `Booking Cancelled (${ref})`, text, html: wrapHtml('Booking Cancelled', text) };
    }
    case 'REFUND_ISSUED': {
      const ref = str(data.referenceCode);
      const refund = formatInr(data.refundPaise);
      const target = str(data.refundTo, 'ORIGINAL') === 'WALLET' ? 'your Let Get Home wallet' : 'your original payment method';
      const text = `A refund of ${refund} for booking ${ref} has been issued to ${target}.`;
      return { subject: `Refund Issued (${ref})`, text, html: wrapHtml('Refund Issued', text) };
    }
    case 'OWNER_APPROVED': {
      const name = str(data.ownerName, 'Partner');
      const text = `Hello ${name}, your owner account has been approved. You can now list properties on Let Get Home.`;
      return { subject: 'Owner Account Approved', text, html: wrapHtml('Owner Account Approved', text) };
    }
    case 'OWNER_REJECTED': {
      const name = str(data.ownerName, 'Partner');
      const reason = str(data.reason, 'Please review your submitted details.');
      const text = `Hello ${name}, your owner application was not approved. Reason: ${reason}`;
      return { subject: 'Owner Application Update', text, html: wrapHtml('Owner Application Update', text) };
    }
    case 'OWNER_DOCS_REQUESTED': {
      const name = str(data.ownerName, 'Partner');
      const reason = str(data.reason, 'Please upload updated KYC documents.');
      const text = `Hello ${name}, please submit additional documents to complete owner verification: ${reason}`;
      return { subject: 'Additional Documents Requested', text, html: wrapHtml('Documents Requested', text) };
    }
    case 'OWNER_SIGNUP_ADMIN': {
      const name = str(data.ownerName, 'Partner');
      const businessName = str(data.businessName, 'Property Partner');
      const email = str(data.email);
      const phone = str(data.phone, 'Not provided');
      const text = `New partner owner signup pending approval: ${businessName} (${name}, ${email}, ${phone}).`;
      return {
        subject: `[Admin] New Owner Approval Request: ${businessName}`,
        text,
        html: wrapHtml('New Owner Approval Request', text),
      };
    }
    case 'GIFT_CARD_RECEIVED': {
      const code = str(data.code);
      const amount = formatInr(data.amountPaise);
      const expiresAt = str(data.expiresAt);
      const text = `You received a Let Get Home gift card worth ${amount}. Code: ${code}. Valid until ${expiresAt}.`;
      return { subject: `You received a ${amount} Let Get Home Gift Card`, text, html: wrapHtml('Gift Card Received', text) };
    }
    case 'CALLBACK_RECEIVED_ADMIN': {
      const name = str(data.name);
      const phone = str(data.phone);
      const preferred = str(data.preferredTime, 'Anytime');
      const city = str(data.city, 'N/A');
      const text = `New callback request from ${name} (${phone}), City: ${city}, Preferred time: ${preferred}.`;
      return { subject: `[Admin] Callback Request from ${name}`, text, html: wrapHtml('New Callback Request', text) };
    }
  }
}
