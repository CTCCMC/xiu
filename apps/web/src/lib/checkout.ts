'use client';
import { supabase } from './supabase';

export async function startCheckout(body: { kind: 'class'; classId: string; ref?: string } | { kind: 'pro'; product: 'pro_month' | 'pro_year' } | { kind: 'cosmetic'; cosmeticId: string; giftTo?: string; note?: string }) {
  const { data } = await supabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Cần đăng nhập');
  const res = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  const out = await res.json();
  if (!res.ok) throw new Error(out.error ?? 'Không tạo được đơn');
  if (out.checkoutUrl) window.location.href = out.checkoutUrl;
  return out as { pending?: boolean; message?: string };
}
