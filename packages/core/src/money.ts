// Pricing and creator revenue split.

export const PRO = {
  monthlyUsd: 9.99,
  yearlyUsd: 99.9,
  trialDays: 7,
  classDiscount: 0.2,
};

export const PLATFORM_CUT = 0.3;
export const STORE_FEE = 0.15; // App Store / Google Play small-business rate
export const GATEWAY_FEE = 0.01; // web payment gateway, estimate

export interface Split {
  gross: number;
  channelFee: number;
  platform: number;
  creator: number;
}

/** Splits one class sale. Channel fee comes off first, then the platform cut on what is left. */
export function splitSale(priceVnd: number, channel: 'web' | 'ios' | 'android', promoZeroCut = false): Split {
  const channelFee = Math.round(priceVnd * (channel === 'web' ? GATEWAY_FEE : STORE_FEE));
  const net = priceVnd - channelFee;
  const platform = promoZeroCut ? 0 : Math.round(net * PLATFORM_CUT);
  return { gross: priceVnd, channelFee, platform, creator: net - platform };
}

export function formatVnd(n: number): string {
  return n.toLocaleString('vi-VN').replace(/,/g, '.') + 'đ';
}

export function formatMillions(n: number): string {
  return (n / 1e6).toFixed(2).replace('.', ',') + ' tr';
}
