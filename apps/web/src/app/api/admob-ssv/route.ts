import { NextResponse } from 'next/server';
import { createPublicKey, verify } from 'node:crypto';
import { rpc, SERVER_SECRET } from '@/lib/server';

/**
 * AdMob rewarded-ad server-side verification. AdMob calls this URL after a user finishes a rewarded ad.
 * The query string is signed with ECDSA (SHA-256); keys come from Google's published verifier key list.
 * The mobile app sets user_id = Supabase user id and custom_data = reward kind (new5 | freeze | ...).
 */
let keys: Record<string, string> | null = null;
let keysAt = 0;

async function verifierKeys() {
  if (keys && Date.now() - keysAt < 3600_000) return keys;
  const res = await fetch('https://www.gstatic.com/admob/reward/verifier-keys.json', { cache: 'no-store' });
  const body = (await res.json()) as { keys: { keyId: number; pem: string }[] };
  keys = Object.fromEntries(body.keys.map((k) => [String(k.keyId), k.pem]));
  keysAt = Date.now();
  return keys;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const raw = url.search.slice(1);
  const sigIdx = raw.indexOf('&signature=');
  if (sigIdx < 0) return NextResponse.json({ ok: false }, { status: 400 });
  const message = raw.slice(0, sigIdx);
  const signature = url.searchParams.get('signature') ?? '';
  const keyId = url.searchParams.get('key_id') ?? '';
  const pem = (await verifierKeys())[keyId];
  if (!pem) return NextResponse.json({ ok: false, error: 'unknown key' }, { status: 400 });
  const sig = Buffer.from(signature.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const ok = verify('sha256', Buffer.from(message), createPublicKey(pem), sig);
  if (!ok) return NextResponse.json({ ok: false, error: 'bad signature' }, { status: 401 });

  const user = url.searchParams.get('user_id');
  const reward = url.searchParams.get('custom_data') ?? 'new5';
  const txn = url.searchParams.get('transaction_id');
  if (!user || !['new5', 'unlock24h', 'freeze', 'retry', 'feedback'].includes(reward)) return NextResponse.json({ ok: true, ignored: true });
  const result = await rpc<string>('grant_ad_reward', { p_secret: SERVER_SECRET, p_user: user, p_reward: reward, p_ref: txn });
  return NextResponse.json({ ok: true, result });
}
