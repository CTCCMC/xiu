import { NextResponse } from 'next/server';
import { sendExpoPush } from '@/lib/push';
import { rpc, SERVER_SECRET } from '@/lib/server';

/** Called by the app right after inserting a nudge. The database decides quiet hours, caps and age rules. */
export async function POST(req: Request) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return NextResponse.json({ error: 'login required' }, { status: 401 });
  const { to } = await req.json();
  const me = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/user`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_KEY!, Authorization: `Bearer ${token}` } }).then((r) => r.json());
  if (!me?.id) return NextResponse.json({ error: 'login required' }, { status: 401 });
  const rows = await rpc<{ token: string; from_name: string }[]>('push_for_nudge', { p_secret: SERVER_SECRET, p_from: me.id, p_to: to });
  if (!rows.length) return NextResponse.json({ ok: true, sent: 0 });
  const r = await sendExpoPush(rows.map((x) => ({ to: x.token, title: `${x.from_name} đang chờ bạn`, body: 'Học vài phút để giữ chuỗi chung nhé.', data: { url: '/chuoi' } })));
  await rpc('log_push', { p_secret: SERVER_SECRET, p_users: [to], p_kind: 'nudge' });
  return NextResponse.json({ ok: true, ...r });
}
