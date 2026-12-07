'use client';
import { useEffect, useState } from 'react';
import { Shell, Flame, Seal } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { supabase, vnToday } from '@/lib/supabase';
import { groupProgress, nudge, openChest } from '@/lib/more';

interface Group { id: string; name: string; seal_char: string; weekly_goal: number; invite_code: string; owner: string }
interface Member { user_id: string; profile: { handle: string; display_name: string; seal_char: string }; today: boolean; weekCards: number }

export default function GroupsPage() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [groups, setGroups] = useState<Group[]>([]);
  const [active, setActive] = useState<Group | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [groupStreak, setGroupStreak] = useState(0);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [nudged, setNudged] = useState<Set<string>>(new Set());

  async function loadGroups() {
    if (!uid) return;
    const { data } = await supabase().from('group_members').select('group:study_groups(*)').eq('user_id', uid);
    const gs = (data ?? []).map((r: { group: Group | Group[] }) => (Array.isArray(r.group) ? r.group[0] : r.group)).filter(Boolean);
    setGroups(gs);
    if (!active && gs[0]) setActive(gs[0]);
  }
  useEffect(() => { loadGroups(); }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!active) return;
    (async () => {
      const sb = supabase();
      const { data: ms } = await sb.from('group_members').select('user_id, profile:profiles(handle, display_name, seal_char)').eq('group_id', active.id);
      const ids: string[] = (ms ?? []).map((m: { user_id: string }) => m.user_id);
      const weekStart = vnToday(-((new Date().getDay() + 6) % 7));
      const { data: acts } = await sb.from('daily_activity').select('user_id, day, reviews, new_items, feed_cards, frozen').in('user_id', ids).gte('day', vnToday(-60));
      const ok = (a: { reviews: number; feed_cards: number; frozen: boolean }) => a.reviews > 0 || a.feed_cards >= 5 || a.frozen;
      const today = vnToday();
      const out: Member[] = (ms ?? []).map((m: { user_id: string; profile: Member['profile'] | Member['profile'][] }) => {
        const mine = (acts ?? []).filter((a: { user_id: string }) => a.user_id === m.user_id);
        return {
          user_id: m.user_id,
          profile: Array.isArray(m.profile) ? m.profile[0] : m.profile,
          today: mine.some((a: { day: string } & Parameters<typeof ok>[0]) => a.day === today && ok(a)),
          weekCards: mine.filter((a: { day: string }) => a.day >= weekStart).reduce((s: number, a: { reviews: number; new_items: number; feed_cards: number }) => s + a.reviews + a.new_items + a.feed_cards, 0),
        };
      });
      setMembers(out);
      // group streak: consecutive days on which every member's day counted
      let n = 0;
      for (let d = out.every((m) => m.today) ? 0 : -1; d > -60; d--) {
        const day = vnToday(d);
        const all = ids.every((id: string) => (acts ?? []).some((a: { user_id: string; day: string } & Parameters<typeof ok>[0]) => a.user_id === id && a.day === day && ok(a)));
        if (!all) break;
        n++;
      }
      setGroupStreak(n);
    })();
  }, [active]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!uid || !name.trim()) return;
    const sb = supabase();
    const { data, error } = await sb.from('study_groups').insert({ name: name.trim(), owner: uid }).select().single();
    if (error) { setMsg(error.message); return; }
    await sb.from('group_members').insert({ group_id: data.id, user_id: uid });
    setName(''); setActive(data); loadGroups();
  }
  async function join(e: React.FormEvent) {
    e.preventDefault();
    if (!uid) return;
    const sb = supabase();
    const { data: g } = await sb.from('study_groups').select('*').eq('invite_code', code.trim().toUpperCase()).maybeSingle();
    if (!g) { setMsg('Mã không đúng.'); return; }
    const { error } = await sb.from('group_members').insert({ group_id: g.id, user_id: uid });
    setMsg(error ? error.message : `Đã vào ${g.name}.`);
    setCode(''); setActive(g); loadGroups();
  }

  const total = members.reduce((s, m) => s + m.weekCards, 0);

  return (
    <Shell>
      <div className="col" style={{ maxWidth: 760, gap: 16 }}>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <h1 style={{ margin: 0, fontSize: 22 }} className="grow">Thư phòng</h1>
          {groups.map((g) => <button key={g.id} className={'btn ' + (active?.id === g.id ? 'btn-dark' : 'btn-soft')} onClick={() => setActive(g)}>{g.name}</button>)}
        </div>
        {active && (
          <>
            <div className="col" style={{ borderRadius: 20, background: 'var(--ink)', color: 'var(--paper)', padding: 18 }}>
              <div className="row"><Flame size={44} /><div className="grow"><div style={{ fontSize: 30, fontWeight: 700 }}>{groupStreak} ngày</div><div style={{ color: '#cbbfaf', fontSize: 13 }}>Chuỗi nhóm chỉ tăng khi cả {members.length} người học · mã mời <b>{active.invite_code}</b></div></div></div>
              <div className="row" style={{ flexWrap: 'wrap' }}>
                {members.map((m) => (
                  <div key={m.user_id} className="col" style={{ alignItems: 'center', gap: 4, width: 70 }}>
                    <Seal ch={m.profile.seal_char} size={44} bg={m.today ? 'var(--seal)' : 'transparent'} fg={m.today ? '#fff6ee' : 'var(--mute)'} />
                    <span style={{ fontSize: 11, color: m.today ? '#7fd1c4' : 'var(--gold)' }}>{m.today ? 'Đã học' : 'Chưa học'}</span>
                    {!m.today && m.user_id !== uid && (
                      <button className="btn" style={{ height: 28, padding: '0 8px', fontSize: 11, background: 'var(--flame)', color: '#fff6ee' }} disabled={nudged.has(m.user_id)}
                        onClick={async () => { await nudge(uid!, m.user_id, 'group'); setNudged(new Set([...nudged, m.user_id])); }}>{nudged.has(m.user_id) ? 'Đã nhắc' : 'Nhắc'}</button>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div className="box col" style={{ padding: 16, gap: 8 }}>
              <div className="row" style={{ justifyContent: 'space-between' }}><b>Mục tiêu tuần: {active.weekly_goal.toLocaleString('vi-VN')} thẻ</b><span className="muted">{total.toLocaleString('vi-VN')}</span></div>
              <div style={{ height: 10, borderRadius: 5, background: 'var(--paper-2)', overflow: 'hidden' }}><div style={{ width: `${Math.min(100, (total / active.weekly_goal) * 100)}%`, height: '100%', background: 'var(--teal)' }} /></div>
              <Chest groupId={active.id} />
            </div>
          </>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
          <form onSubmit={create} className="box col" style={{ padding: 16 }}><b>Tạo Thư phòng</b><input className="input" placeholder="Tên nhóm, ví dụ Ôn thi HSK 2" value={name} onChange={(e) => setName(e.target.value)} /><button className="btn btn-primary">Tạo</button></form>
          <form onSubmit={join} className="box col" style={{ padding: 16 }}><b>Vào bằng mã</b><input className="input" placeholder="Mã 6 ký tự" value={code} onChange={(e) => setCode(e.target.value)} /><button className="btn btn-dark">Vào nhóm</button></form>
        </div>
        {msg && <span className="muted">{msg}</span>}
      </div>
    </Shell>
  );
}

function Chest({ groupId }: { groupId: string }) {
  const [p, setP] = useState<{ cards: number; goal: number; opened: boolean } | null>(null);
  const [msg, setMsg] = useState('');
  const [pop, setPop] = useState(false);
  useEffect(() => { groupProgress(groupId).then(setP); }, [groupId]);
  if (!p) return null;
  if (p.opened) return <div className="chip chip-teal" style={{ alignSelf: 'flex-start' }}>Đã mở rương tuần này. Hẹn tuần sau!</div>;
  const ready = p.cards >= p.goal;
  return (
    <div className="row" style={{ gap: 10, alignItems: 'center' }}>
      <span style={{ fontSize: 34, display: 'inline-block', transform: pop ? 'scale(1.4) rotate(-8deg)' : 'none', transition: 'transform .4s cubic-bezier(.2,.9,.3,1.4)' }} aria-hidden>{ready ? '🎁' : '🔒'}</span>
      {ready ? (
        <button className="btn btn-primary" onClick={async () => {
          const r = await openChest(groupId);
          setPop(true);
          setMsg(r === 'ok' ? 'Mở rương! Mỗi người +2 băng giữ chuỗi và Khung Thư phòng.' : r === 'already_opened' ? 'Rương đã được mở.' : 'Chưa đủ mục tiêu.');
          setTimeout(() => groupProgress(groupId).then(setP), 1500);
        }}>Mở Rương Thư phòng</button>
      ) : <span className="muted" style={{ fontSize: 12 }}>Còn {(p.goal - p.cards).toLocaleString('vi-VN')} thẻ nữa để cả nhóm mở Rương: +2 băng giữ chuỗi mỗi người và Khung Thư phòng.</span>}
      {msg && <span className="chip">{msg}</span>}
    </div>
  );
}
