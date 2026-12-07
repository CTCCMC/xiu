'use client';
import { useEffect, useState } from 'react';
import { formatVnd } from '@xiu/core';
import { PageHeader } from '@/components/PageHeader';
import { Shell, Seal } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { startCheckout } from '@/lib/checkout';
import { sealBg, type Cosmetic, type Friend, type Gift, EARN_LABEL, GIFT_ERR, claimMilestones, cosmetics, equip, friends, markGiftsSeen, myGifts, sendFreeze } from '@/lib/more';

export default function GiftsPage() {
  const { session, profile, refresh } = useAuth();
  const uid = session?.user.id;
  const [all, setAll] = useState<Cosmetic[]>([]);
  const [owned, setOwned] = useState<Set<string>>(new Set());
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [fr, setFr] = useState<Friend[]>([]);
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const [fresh, setFresh] = useState<string[]>([]);

  async function load() {
    if (!uid) return;
    const got = await claimMilestones();
    if (got.length) setFresh(got);
    const [c, g, f] = await Promise.all([cosmetics(uid), myGifts(uid), friends(uid)]);
    setAll(c.all); setOwned(c.owned); setGifts(g); setFr(f);
    if (g.some((x) => !x.seen_at)) markGiftsSeen();
  }
  useEffect(() => { load(); }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  const current = (c: Cosmetic) => {
    const short = c.id.replace(/^(seal|theme|frame)-/, '');
    return c.kind === 'seal' ? profile?.seal_style === short : c.kind === 'theme' ? profile?.theme === short : profile?.frame === short;
  };
  const nameOf = (id: string | null) => all.find((c) => c.id === id)?.name ?? id;

  return (
    <Shell>
      <div className="page">
        <PageHeader title="Quà và con dấu" sub="Tặng bạn bè, đổi con dấu, xem đồ đã mở khoá." />
        {fresh.length > 0 && <div className="box rise" style={{ padding: 16, background: 'var(--gold)' }}>🎉 Bạn vừa mở khoá: <b>{fresh.map(nameOf).join(', ')}</b></div>}

        {gifts.length > 0 && (
          <section className="col" style={{ gap: 8 }}>
            <h2 className="section-title">Quà nhận được</h2>
            {gifts.map((g) => (
              <div key={g.id} className="box row" style={{ padding: 12, gap: 10, outline: g.seen_at ? undefined : '2px solid var(--seal)' }}>
                <Seal ch={g.from?.seal_char ?? '友'} size={36} />
                <div className="col grow" style={{ gap: 2 }}>
                  <span><b>{g.from?.display_name}</b> tặng bạn {g.kind === 'freeze' ? '1 băng giữ chuỗi' : `con dấu ${nameOf(g.cosmetic_id)}`}</span>
                  {g.note && <span className="muted">“{g.note}”</span>}
                </div>
                <span className="muted" style={{ fontSize: 12 }}>{new Date(g.created_at).toLocaleDateString('vi-VN')}</span>
              </div>
            ))}
          </section>
        )}

        <section className="box col" style={{ padding: 16, gap: 10 }}>
          <h2 className="section-title">Tặng bạn bè</h2>
          {fr.length === 0 ? <span className="muted">Theo dõi nhau, mở chuỗi đôi hoặc vào chung Thư phòng để tặng quà.</span> : (
            <>
              <select className="input" value={to} onChange={(e) => setTo(e.target.value)}>
                <option value="">Chọn người nhận</option>
                {fr.map((f) => <option key={f.id} value={f.id}>{f.display_name} (@{f.handle})</option>)}
              </select>
              <input className="input" maxLength={120} placeholder="Lời nhắn (không bắt buộc)" value={note} onChange={(e) => setNote(e.target.value)} />
              <div className="actions">
                <button className="btn btn-dark" disabled={!to} onClick={async () => {
                  const r = await sendFreeze(to, note);
                  setMsg(r === 'ok' ? 'Đã tặng 1 băng giữ chuỗi.' : GIFT_ERR[r] ?? r);
                  if (r === 'ok') refresh();
                }}>Tặng 1 băng giữ chuỗi (bạn có {profile?.streak_freezes ?? 0})</button>
              </div>
              <span className="muted" style={{ fontSize: 13 }}>Muốn tặng con dấu? Chọn người nhận rồi bấm Tặng ở con dấu bên dưới.</span>
              {msg && <span className="chip">{msg}</span>}
            </>
          )}
        </section>

        <section className="col" style={{ gap: 10 }}>
          <h2 className="section-title">Tủ đồ</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 10 }}>
            {all.map((c) => {
              const own = owned.has(c.id) || c.price_vnd === 0;
              const short = c.id.replace(/^(seal|theme|frame)-/, '');
              return (
                <div key={c.id} className="box col" style={{ padding: 14, gap: 8, alignItems: 'center', textAlign: 'center' }}>
                  {c.kind === 'seal' ? <Seal ch={profile?.seal_char ?? '学'} size={56} bg={sealBg(short)} />
                    : <div style={{ width: 56, height: 56, borderRadius: 14, border: c.kind === 'frame' ? '4px double var(--gold)' : 0, background: c.kind === 'theme' ? (short === 'muc-dem' ? '#1F1A16' : '#EFE6D4') : 'transparent' }} />}
                  <b>{c.name}</b>
                  <span className="muted" style={{ fontSize: 12 }}>{c.kind === 'seal' ? 'Con dấu' : c.kind === 'frame' ? 'Khung' : 'Giao diện'}</span>
                  {own ? (
                    current(c) ? <span className="chip chip-teal">Đang dùng</span>
                      : <button className="btn btn-soft btn-sm btn-block" onClick={async () => { await equip(uid!, c); refresh(); }}>Dùng</button>
                  ) : c.price_vnd ? (
                    <div className="row" style={{ gap: 6, width: '100%' }}>
                      <button className="btn btn-primary btn-sm btn-block" onClick={() => startCheckout({ kind: 'cosmetic', cosmeticId: c.id }).then((r) => r.message && setMsg(r.message)).catch((e) => setMsg(e.message))}>{formatVnd(c.price_vnd)}</button>
                    </div>
                  ) : <span className="muted" style={{ fontSize: 12 }}>Mở khoá: {EARN_LABEL[c.earned_by ?? ''] ?? c.earned_by}</span>}
                  {!!c.price_vnd && to && <button className="btn btn-dark btn-sm btn-block" onClick={() => startCheckout({ kind: 'cosmetic', cosmeticId: c.id, giftTo: to, note }).then((r) => r.message && setMsg(r.message)).catch((e) => setMsg(e.message))}>Tặng {fr.find((f) => f.id === to)?.display_name}</button>}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </Shell>
  );
}
