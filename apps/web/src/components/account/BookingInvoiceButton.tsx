'use client';

import { Download } from 'lucide-react';
import type { GuestBookingItem } from '../../lib/account-api';

const SHOW_TODO = process.env.NEXT_PUBLIC_SHOW_TODO === 'true';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatInr(paise: number): string {
  return `₹${(paise / 100).toFixed(2)}`;
}

export function BookingInvoiceButton({
  booking,
  guestEmail,
}: {
  booking: GuestBookingItem;
  guestEmail?: string;
}) {
  function downloadInvoice() {
    const propertyName = escapeHtml(booking.room.property.name);
    const roomName = escapeHtml(`${booking.room.name} (${booking.room.roomType})`);
    const ref = escapeHtml(booking.referenceCode);
    const cityArea = escapeHtml(
      [booking.room.property.area?.name, booking.room.property.city?.name].filter(Boolean).join(', '),
    );
    const issuerFooter = SHOW_TODO
      ? '<p style="margin-top:20px;color:#666;font-size:12px;">TODO-confirm: Registered GSTIN &amp; legal billing address pending lead confirmation.</p>'
      : '<p style="margin-top:20px;color:#666;font-size:12px;">Generated electronically by Let Get Home for stay reference.</p>';

    const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Invoice ${ref}</title>
<style>body{font-family:Arial,sans-serif;max-width:720px;margin:32px auto;padding:0 16px;color:#2b2b2b}
h1{color:#c94f00;margin-bottom:4px}table{width:100%;border-collapse:collapse;margin-top:16px}
td,th{border-bottom:1px solid #ede7df;padding:10px 6px;text-align:left;font-size:14px}
.num{text-align:right}.total{font-weight:700;font-size:16px}</style></head>
<body>
<h1>Let Get Home — Stay Invoice</h1>
<p><strong>Booking Reference:</strong> ${ref} &nbsp;|&nbsp; <strong>Status:</strong> ${escapeHtml(booking.status)}</p>
<p><strong>Property:</strong> ${propertyName}${cityArea ? ` (${cityArea})` : ''}<br>
<strong>Address:</strong> ${escapeHtml(booking.room.property.addressLine)}<br>
<strong>Room:</strong> ${roomName}<br>
<strong>Guest Email:</strong> ${escapeHtml(guestEmail || 'Guest')}<br>
<strong>Stay Window:</strong> ${new Date(booking.startAt).toLocaleString()} to ${new Date(booking.endAt).toLocaleString()}</p>
<table>
  <tr><th>Description</th><th class="num">Amount (INR)</th></tr>
  <tr><td>Room tariff (${escapeHtml(booking.bookingType)})</td><td class="num">${formatInr(booking.baseAmountPaise)}</td></tr>
  <tr><td>Coupon discount</td><td class="num">-${formatInr(booking.discountPaise)}</td></tr>
  <tr><td>GST</td><td class="num">${formatInr(booking.gstPaise)}</td></tr>
  <tr><td>Wallet credit applied</td><td class="num">-${formatInr(booking.walletUsedPaise)}</td></tr>
  <tr class="total"><td>Total Payable / Paid</td><td class="num">${formatInr(booking.totalAmountPaise)}</td></tr>
</table>
${issuerFooter}
</body></html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `invoice-${booking.referenceCode}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <button
      type="button"
      onClick={downloadInvoice}
      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--color-input-border)] bg-white px-4 text-sm font-semibold text-[var(--color-ink)] hover:border-[var(--color-brand-orange)]"
    >
      <Download className="h-4 w-4 text-[var(--color-brand-orange)]" aria-hidden="true" />
      <span>Download invoice</span>
    </button>
  );
}
