import { NextResponse } from 'next/server';
import { sendExpoPush } from '@/lib/push';
import { rpc, SERVER_SECRET } from '@/lib/server';

interface Target { user_id: string; token: string; streak: number }
interface Pick { word: { word: string; pinyin: string; hanviet: string | null; meaning: string | null } | null }

/**
 * Vercel Cron (see vercel.json): ?kind=wotd at 08:00 and ?kind=streak at 19:30 Vietnam time.
 * At most 2 pushes per person per day; no guilt-trip copy.
 */
export async function GET(req: Request) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const kind = new URL(req.url).searchParams.get('kind') === 'streak' ? 'streak' : 'wotd';
  const targets = await rpc<Target[]>('push_targets', { p_secret: SERVER_SECRET, p_kind: kind });
  let title = '', body = '';
  if (kind === 'wotd') {
    const p = await rpc<Pick>('daily_pick', {});
    if (!p.word) return NextResponse.json({ ok: true, sent: 0 });
    title = `Từ của ngày: ${p.word.word}`;
    body = `${p.word.pinyin} · ${p.word.hanviet ?? ''} · ${p.word.meaning ?? ''}`.replace(/ · $/, '');
  }
  const msgs = targets.map((t) => kind === 'wotd'
    ? { to: t.token, title, body, data: { url: '/' } }
    : { to: t.token, title: `Chuỗi ${t.streak} ngày đang chờ bạn`, body: 'Ôn vài thẻ là giữ được chuỗi hôm nay.', data: { url: '/on-tap' } });
  const r = await sendExpoPush(msgs);
  await rpc('log_push', { p_secret: SERVER_SECRET, p_users: [...new Set(targets.map((t) => t.user_id))], p_kind: kind });
  return NextResponse.json({ ok: true, ...r });
}
