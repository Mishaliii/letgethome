import type { CouponValidationResponse, RatePlanType } from '@letgethome/types';

export interface CouponRecordLike {
  id: string;
  code: string;
  discountType: 'PERCENT' | 'FLAT_PAISE';
  value: number;
  maxDiscountPaise: number | null;
  minBookingPaise: number;
  applicableType: string | null;
  maxUses: number | null;
  perUserLimit: number;
  usedCount: number;
  validFrom: Date;
  validTo: Date;
  isActive: boolean;
}

export function evaluateCoupon(
  coupon: CouponRecordLike | null,
  codeInput: string,
  baseAmountPaise: number,
  bookingType: RatePlanType,
  userUsageCount: number,
  now = new Date(),
): CouponValidationResponse {
  const code = codeInput.trim().toUpperCase();
  if (!coupon || !coupon.isActive) {
    return { valid: false, code, discountPaise: 0, reason: 'Coupon not found or inactive' };
  }
  if (now < coupon.validFrom || now > coupon.validTo) {
    return { valid: false, code, discountPaise: 0, reason: 'Coupon is expired or not yet active' };
  }
  if (coupon.applicableType && coupon.applicableType !== bookingType) {
    return { valid: false, code, discountPaise: 0, reason: `Coupon is valid for ${coupon.applicableType} stays only` };
  }
  if (baseAmountPaise < coupon.minBookingPaise) {
    return { valid: false, code, discountPaise: 0, reason: 'Booking amount is below coupon minimum' };
  }
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return { valid: false, code, discountPaise: 0, reason: 'Coupon usage limit reached' };
  }
  if (userUsageCount >= coupon.perUserLimit) {
    return { valid: false, code, discountPaise: 0, reason: 'Per-user coupon limit reached' };
  }

  let discountPaise =
    coupon.discountType === 'PERCENT'
      ? Math.round((baseAmountPaise * coupon.value) / 100)
      : coupon.value;
  if (coupon.maxDiscountPaise !== null) {
    discountPaise = Math.min(discountPaise, coupon.maxDiscountPaise);
  }
  discountPaise = Math.min(discountPaise, baseAmountPaise);

  return { valid: true, code, discountPaise };
}
