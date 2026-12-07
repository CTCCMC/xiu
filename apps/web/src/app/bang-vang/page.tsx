'use client';
import { useEffect, useState } from 'react';
import { creatorTitle } from '@xiu/core';
import { PageHeader } from '@/components/PageHeader';
import { Shell, Seal } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { RollingNumber, TravelBar, useFlip } from '@/components/motion';
import { HUE, mixColour } from '@xiu/core';

type Tab = 'week' | 'friends' | 'creators';
interface Row { user_id: string; handle: string; display_name: string; seal_char: string; score: number; sub: string }

export default function LeaderboardPage() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [tab, setTab] = useState<Tab>('week');
  const [rows, setRows] = useState<Row[]>([]);
  const listRef = useFlip<HTMLDivElement>();

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const sb = supabase();
      if (tab === 'creators') {
        const { data } = await sb.from('creator_leaderboard').select('*').order('points', { ascending: false }).limit(50);
        setRows((data ?? []).map((r: { user_id: string; handle: string; display_name: string; seal_char: string; points: number; defaults: number }) => ({ ...r, score: r.points, sub: `${creatorTitle(r.points)} · ${r.defaults} câu mặc định` })));
        return;
      }
      // Weekly reviews come from each person's own log; the view only returns rows the reader may see,
      // so the weekly board is computed from activity counts which are public.
      const weekStart = new Date(Date.now() + 7 * 3600000);
      weekStart.setUTCDate(weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7));
      let ids: string[] | null = null;
      if (tab === 'friends') {
        const { data: f } = await sb.from('follows').select('followee').eq('follower', uid);
        ids = [uid, ...(f ?? []).map((x: { followee: string }) => x.followee)];
      }
      let q = sb.from('daily_activity').select('user_id, reviews, new_items, feed_cards').gte('day', weekStart.toISOString().slice(0, 10));
      if (ids) q = q.in('user_id', ids);
      const { data: acts } = await q.limit(5000);
      const sums = new Map<string, number>();
      for (const a of acts ?? []) sums.set(a.user_id, (sums.get(a.user_id) ?? 0) + a.reviews + a.new_items + a.feed_cards);
      const top = [...sums.entries()].sort((a, b) => b[1] - a[1]).slice(0, 50);
      const { data: ps } = await sb.from('profiles').select('id, handle, display_name, seal_char').in('id', top.map((t) => t[0]));
      const pm = new Map((ps ?? []).map((p: { id: string }) => [p.id, p]));
      setRows(top.map(([id, score]) => ({ user_id: id, ...(pm.get(id) as unknown as Omit<Row, 'user_id' | 'score' | 'sub'>), score, sub: 'thẻ tuần này' })));
    })();
  }, [tab, uid]);

  return (
    <Shell>
      <div className="page">
        <PageHeader title="Bảng vàng" actions={
          <div className="seg" role="tablist">
            {([['week', 'Tuần'], ['friends', 'Bạn bè'], ['creators', 'Sáng tác']] as [Tab, string][]).map(([t, l]) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{l}</button>
            ))}
          </div>
        } />
        <div className="muted" style={{ fontSize: 13 }}>{tab === 'creators' ? 'Điểm Sáng tác: +1 mỗi lượt thích, +3 khi có người dùng câu của bạn, +50 khi được chọn làm mặc định.' : 'Đặt lại mỗi thứ Hai.'}</div>
        <div className="box" ref={listRef}>
          {rows.length === 0 && <p className="muted" style={{ padding: 16 }}>Chưa có ai trên bảng tuần này.</p>}
          {rows.map((r, i) => (
            <div key={r.user_id} data-flip={r.user_id} className="row cell" style={{ ['--i' as string]: i * 4, padding: '12px 16px', borderBottom: '1px solid var(--paper-2)', background: r.user_id === uid ? '#fbf3ee' : undefined }}>
              <span style={{ width: 28, fontWeight: 700, color: i < 3 ? 'var(--seal)' : 'var(--ink-3)' }}>{i + 1}</span>
              <Seal ch={r.seal_char ?? '学'} size={36} />
              <div className="grow"><b>{r.display_name}</b> <span className="muted" style={{ fontSize: 12 }}>@{r.handle}</span><div className="muted" style={{ fontSize: 12 }}>{r.sub}</div>
                <TravelBar share={rows[0]?.score ? r.score / rows[0].score : 0} height={5} delayMs={i * 60} colour={(v) => (i === 0 ? HUE.gold : mixColour(HUE.paleGold, HUE.gold, v))} style={{ marginTop: 6, maxWidth: 260 }} /></div>
              <b style={{ fontSize: 17 }}><RollingNumber value={r.score.toLocaleString('vi-VN')} /></b>
            </div>
          ))}
        </div>
      </div>
    </Shell>
  );
}
