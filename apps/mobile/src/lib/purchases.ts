import { Platform } from 'react-native';

// RevenueCat handles App Store and Google Play subscriptions. The webhook (web /api/revenuecat) writes the
// result to Supabase, so `is_pro` is the single source of truth on every device.
const IOS_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS ?? '';
const ANDROID_KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID ?? '';

let configured = false;

async function rc() {
  if (Platform.OS === 'web') return null;
  const key = Platform.OS === 'ios' ? IOS_KEY : ANDROID_KEY;
  if (!key) return null;
  try {
    const mod = await import('react-native-purchases');
    return { Purchases: mod.default, key };
  } catch {
    return null; // native module missing (Expo Go)
  }
}

export async function initPurchases(userId: string) {
  const r = await rc();
  if (!r || configured) return;
  r.Purchases.configure({ apiKey: r.key, appUserID: userId });
  configured = true;
}

export interface ProPackage { id: string; title: string; price: string; buy: () => Promise<boolean> }

export async function proPackages(): Promise<ProPackage[]> {
  const r = await rc();
  if (!r || !configured) return [];
  const offerings = await r.Purchases.getOfferings();
  const pkgs = offerings.current?.availablePackages ?? [];
  return pkgs.map((p) => ({
    id: p.identifier,
    title: p.packageType === 'ANNUAL' ? 'Theo năm' : p.packageType === 'MONTHLY' ? 'Theo tháng' : p.product.title,
    price: p.product.priceString,
    buy: async () => {
      try {
        const res = await r.Purchases.purchasePackage(p);
        return Object.keys(res.customerInfo.entitlements.active).length > 0;
      } catch {
        return false;
      }
    },
  }));
}

/** Buys a class as a non-consumable in-app product (id stored on the class as iap_product_id). */
export async function buyClassInApp(productId: string): Promise<boolean> {
  const r = await rc();
  if (!r || !configured) return false;
  try {
    const products = await r.Purchases.getProducts([productId], r.Purchases.PRODUCT_CATEGORY.NON_SUBSCRIPTION);
    if (!products[0]) return false;
    await r.Purchases.purchaseStoreProduct(products[0]);
    return true;
  } catch {
    return false;
  }
}

export async function restorePurchases() {
  const r = await rc();
  if (!r || !configured) return;
  await r.Purchases.restorePurchases();
}
