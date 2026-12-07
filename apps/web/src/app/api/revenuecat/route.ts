import { NextResponse } from 'next/server';
import { rpc, SERVER_SECRET } from '@/lib/server';

/**
 * RevenueCat webhook for app-store subscriptions (iOS, Android). Configure in RevenueCat with the
 * Authorization header value from REVENUECAT_WEBHOOK_AUTH. app_user_id must be the Supabase user id.
 */
export async function POST(req: Request) {
  if (!process.env.REVENUECAT_WEBHOOK_AUTH || req.headers.get('authorization') !== process.env.REVENUECAT_WEBHOOK_AUTH) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const { event } = await req.json();
  if (!event?.app_user_id) return NextResponse.json({ ok: true, ignored: true });
  const platform0 = event.store === 'APP_STORE' ? 'ios' : event.store === 'PLAY_STORE' ? 'android' : 'web';
  // One-off class purchases: product ids start with "class_".
  if (event.type === 'NON_RENEWING_PURCHASE' && String(event.product_id ?? '').startsWith('class_')) {
    const result = await rpc('iap_class_purchase', { p_secret: SERVER_SECRET, p_user: event.app_user_id, p_product: event.product_id, p_txn: String(event.transaction_id ?? event.id), p_platform: platform0 });
    return NextResponse.json({ ok: true, result });
  }
  const active = ['INITIAL_PURCHASE', 'RENEWAL', 'PRODUCT_CHANGE', 'UNCANCELLATION', 'NON_RENEWING_PURCHASE'].includes(event.type);
  const status = active ? (event.period_type === 'TRIAL' ? 'trial' : 'active')
    : event.type === 'BILLING_ISSUE' ? 'grace'
    : event.type === 'CANCELLATION' ? 'cancelled'
    : event.type === 'EXPIRATION' ? 'expired' : null;
  if (!status) return NextResponse.json({ ok: true, ignored: true });
  const platform = event.store === 'APP_STORE' ? 'ios' : event.store === 'PLAY_STORE' ? 'android' : 'web';
  const expires = event.expiration_at_ms ? new Date(event.expiration_at_ms).toISOString() : null;
  await rpc('set_subscription', { p_secret: SERVER_SECRET, p_user: event.app_user_id, p_platform: platform, p_product: event.product_id ?? 'pro', p_status: status, p_expires: expires });
  return NextResponse.json({ ok: true });
}
