import 'server-only';
import { createHmac } from 'node:crypto';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY!;
export const SERVER_SECRET = process.env.XIU_SERVER_SECRET ?? '';

/** Calls a Postgres RPC. Pass the user's access token to act as them, or nothing to call as the server. */
export async function rpc<T = unknown>(fn: string, args: Record<string, unknown>, userToken?: string): Promise<T> {
  const res = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${userToken ?? KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    cache: 'no-store',
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.message ?? `rpc ${fn} failed`);
  return body as T;
}

// ---------- PayOS (VietQR bank transfer, cards, wallets) ----------
const PAYOS = {
  clientId: process.env.PAYOS_CLIENT_ID ?? '',
  apiKey: process.env.PAYOS_API_KEY ?? '',
  checksumKey: process.env.PAYOS_CHECKSUM_KEY ?? '',
};
export const payosConfigured = () => Boolean(PAYOS.clientId && PAYOS.apiKey && PAYOS.checksumKey);

function hmac(data: string) {
  return createHmac('sha256', PAYOS.checksumKey).update(data).digest('hex');
}

export async function payosCreateLink(p: { orderCode: number; amount: number; description: string; returnUrl: string; cancelUrl: string }) {
  const description = p.description.slice(0, 25);
  const signature = hmac(`amount=${p.amount}&cancelUrl=${p.cancelUrl}&description=${description}&orderCode=${p.orderCode}&returnUrl=${p.returnUrl}`);
  const res = await fetch('https://api-merchant.payos.vn/v2/payment-requests', {
    method: 'POST',
    headers: { 'x-client-id': PAYOS.clientId, 'x-api-key': PAYOS.apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...p, description, signature }),
  });
  const body = await res.json();
  if (body.code !== '00') throw new Error(body.desc ?? 'PayOS error');
  return body.data as { checkoutUrl: string; qrCode: string; paymentLinkId: string };
}

/** Verifies a PayOS webhook: HMAC-SHA256 over the data object's keys sorted, joined as key=value&. */
export function payosVerify(data: Record<string, unknown>, signature: string): boolean {
  const str = Object.keys(data).sort().map((k) => {
    const v = data[k];
    return `${k}=${v === null || v === undefined || v === 'null' || v === 'undefined' ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)}`;
  }).join('&');
  return Boolean(PAYOS.checksumKey) && hmac(str) === signature;
}
