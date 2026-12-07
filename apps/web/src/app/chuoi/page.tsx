'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { STREAK_MILESTONES } from '@xiu/core';
import { PageHeader } from '@/components/PageHeader';
import { Shell, Flame, Seal } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { supabase, vnToday } from '@/lib/supabase';
import { nudge } from '@/lib/more';
import { RollingNumber, TravelBar } from '@/components/motion';
import { HUE, mixColour } from '@xiu/core';

interface Pair { id: string; status: string; partner: { id: string; handle: string; display_name: string; seal_char: string }; days: number; partnerToday: boolean; incoming: boolean }

export default function StreakPage() {
  const { session, profile, streak, refresh } = useAuth();
  const uid = session?.user.id;
  const [week, setWeek] = useState<{ day: string; ok: boolean; frozen: boolean }[]>([]);
  const [pairs, setPairs] = useState<Pair[]>([]);
  const [handle, setHandle] = useState('');
  const [msg, setMsg] = useState('');
  const [nudged, setNudged] = useState<Set<string>>(new Set());

  async function load() {
    if (!uid) return;
    const sb = supabase();
    const days = Array.from({ length: 7 }, (_, i) => vnToday(i - 6));
    const { data: act } = await sb.from('daily_activity').select('*').eq('user_id', uid).in('day', days);
    type A = { day: string; reviews: number; feed_cards: number; frozen: boolean };
    const m = new Map<string, A>((act ?? []).map((a: A) => [a.day, a]));
    setWeek(days.map((d) => { const a = m.get(d); return { day: d, ok: !!a && (a.reviews > 0 || a.feed_cards >= 5 || a.frozen), frozen: !!a?.frozen }; }));
    const { data: ps } = await sb.from('pair_streaks').select('*').or(`user_a.eq.${uid},user_b.eq.${uid}`).neq('status', 'ended');
    const out: Pair[] = [];
    for (const p of ps ?? []) {
      const pid = p.user_a === uid ? p.user_b : p.user_a;
      const { data: partner } = await sb.from('profiles').select('id, handle, display_name, seal_char').eq('id', pid).single();
      const { data: days } = await sb.rpc('pair_streak_days', { p_pair: p.id });
      const { data: pa } = await sb.from('daily_activity').select('reviews, feed_cards, frozen').eq('user_id', pid).eq('day', vnToday()).maybeSingle();
      if (!partner) continue;
      out.push({ id: p.id, status: p.status, partner, days: Number(days ?? 0), partnerToday: !!pa && (pa.reviews > 0 || pa.feed_cards >= 5 || pa.frozen), incoming: p.status === 'pending' && p.user_b === uid });
    }
    setPairs(out);
  }
  useEffect(() => { load(); }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    if (!uid) return;
    const sb = supabase();
    const { data: p } = await sb.from('profiles').select('id').eq('handle', handle.replace('@', '').trim()).maybeSingle();
    if (!p) { setMsg('Không tìm thấy người dùng này.'); return; }
    const { error } = await sb.from('pair_streaks').insert({ user_a: uid, user_b: p.id });
    setMsg(error ? 'Đã có chuỗi đôi với người này.' : 'Đã gửi lời mời chuỗi đôi.');
    setHandle('');
    load();
  }

  async function freeze() {
    const { data } = await supabase().rpc('use_freeze');
    setMsg(data ? 'Đã dùng 1 lượt đóng băng cho hôm qua.' : 'Hôm qua không cần đóng băng hoặc bạn đã hết lượt.');
    refresh(); load();
  }

  const next = STREAK_MILESTONES.find((m) => m.days > streak);

  return (
    <Shell>
      <div className="page">
        <PageHeader title="Chuỗi ngày" sub="Học mỗi ngày để giữ lửa, một mình hoặc cùng bạn." />
        <div className="col" style={{ borderRadius: 22, background: 'var(--ink)', color: 'var(--paper)', padding: 22 }}>
          <div className="row" style={{ flexWrap: 'wrap' }}><Flame size={58} /><div className="grow" style={{ minWidth: 160 }}><div style={{ fontSize: 44, fontWeight: 700, lineHeight: 1 }}><RollingNumber value={streak} /></div><div style={{ color: '#cbbfaf' }}>ngày liên tục{next ? ` · còn ${next.days - streak} ngày tới ${next.reward}` : ''}</div>
            {next && <TravelBar share={streak / next.days} height={6} interactive={false} colour={(v) => mixColour(HUE.gold, HUE.flame, v)} style={{ marginTop: 10, maxWidth: 320 }} />}</div>
            <button className="btn" style={{ background: '#dceaf2', color: '#1e5a7a' }} onClick={freeze}>Đóng băng ({profile?.streak_freezes ?? 0})</button></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6, textAlign: 'center' }}>
            {week.map((d) => (
              <div key={d.day} className="col" style={{ alignItems: 'center', gap: 4 }}>
                <span style={{ fontSize: 11, color: 'var(--mute)' }}>{['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(d.day + 'T12:00:00').getDay()]}</span>
                <span style={{ width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 12,
                  background: d.frozen ? '#dceaf2' : d.ok ? 'var(--flame)' : 'transparent', color: d.frozen ? '#1e5a7a' : '#fff6ee', boxShadow: d.ok ? 'none' : 'inset 0 0 0 2px var(--flame)' }}>{d.frozen ? '*' : d.ok ? '✓' : ''}</span>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 13, color: '#cbbfaf' }}>Một ngày được tính khi xong ôn tập hoặc lướt 5 thẻ.</div>
        </div>

        <section className="col">
          <h2 className="section-title">Chuỗi đôi</h2>
          <div className="box">
            {pairs.length === 0 && <p className="muted" style={{ padding: '0 16px' }}>Chưa có chuỗi đôi. Mời một người bạn bên dưới.</p>}
            {pairs.map((p) => (
              <div key={p.id} className="row" style={{ padding: '12px 14px', borderBottom: '1px solid var(--paper-2)' }}>
                <Seal ch={p.partner.seal_char} size={40} />
                <div className="grow"><b>{p.partner.display_name}</b> <span className="muted">@{p.partner.handle}</span>
                  <div style={{ fontSize: 12, color: p.partnerToday ? 'var(--teal)' : 'var(--warn)' }}>{p.status === 'pending' ? (p.incoming ? 'Mời bạn giữ chuỗi đôi' : 'Đang chờ chấp nhận') : p.partnerToday ? 'Đã học hôm nay' : 'Chưa học hôm nay'}</div></div>
                <span className="row" style={{ gap: 3, fontWeight: 700, color: 'var(--seal)' }}><Flame size={16} />{p.days}</span>
                {p.incoming && <button className="btn btn-primary" onClick={async () => { await supabase().from('pair_streaks').update({ status: 'active', started_on: vnToday() }).eq('id', p.id); load(); }}>Nhận</button>}
                {p.status === 'active' && !p.partnerToday && (
                  <button className="btn btn-primary" disabled={nudged.has(p.partner.id)} onClick={async () => {
                    await nudge(uid!, p.partner.id, 'pair');
                    setNudged(new Set([...nudged, p.partner.id]));
                  }}>{nudged.has(p.partner.id) ? 'Đã nhắc' : `Nhắc ${p.partner.display_name.split(' ').pop()}`}</button>
                )}
              </div>
            ))}
            <form onSubmit={invite} className="row" style={{ padding: 12 }}>
              <input className="input" placeholder="@tên người dùng của bạn bè" value={handle} onChange={(e) => setHandle(e.target.value)} />
              <button className="btn btn-dark">Mời chuỗi đôi</button>
            </form>
          </div>
          {msg && <span className="muted" style={{ fontSize: 13 }}>{msg}</span>}
        </section>

        <Link href="/thu-phong" className="box row" style={{ padding: 14, textDecoration: 'none' }}>
          <Seal ch="书" size={44} bg="var(--teal)" /><div className="grow"><b>Thư phòng</b><div className="muted" style={{ fontSize: 12 }}>Chuỗi nhóm chỉ tăng khi cả nhóm cùng học</div></div><span>→</span>
        </Link>

        <section>
          <h2 className="section-title">Mốc thưởng</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
            {STREAK_MILESTONES.map((m, i) => {
              const got = streak >= m.days;
              return (
                <div key={m.days} className="col cell" style={{ ['--i' as string]: i * 10, alignItems: 'center', gap: 5, textAlign: 'center' }}>
                  <span style={{ width: 52, height: 52, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 22,
                    background: got ? 'var(--seal)' : 'var(--paper-2)', color: got ? '#fff6ee' : '#b7aa97', border: got ? 0 : '2px dashed #c9bca8' }} className="han">{m.glyph}</span>
                  <b style={{ fontSize: 12 }}>{m.days} ngày</b><span className="muted" style={{ fontSize: 11 }}>{m.reward}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </Shell>
  );
}
