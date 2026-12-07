'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Character } from '@xiu/core';
import { scholarTitle } from '@xiu/core';
import { Shell, Flame, Seal } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { allCharacters, dueCards, myCards, newAllowance, nextNewChars } from '@/lib/data';
import { supabase } from '@/lib/supabase';

type Cell = { ch: string; state: 'known' | 'learning' | 'new' | 'today' };

export default function Home() {
  const { session, profile, isPro, streak, loading } = useAuth();
  if (!loading && !session) return <Landing />;
  return (
    <Shell>
      <Dashboard name={profile?.display_name ?? ''} isPro={isPro} streak={streak} uid={session?.user.id} />
    </Shell>
  );
}

function Dashboard({ name, isPro, streak, uid }: { name: string; isPro: boolean; streak: number; uid?: string }) {
  const [due, setDue] = useState<number | null>(null);
  const [news, setNews] = useState<Character[]>([]);
  const [allow, setAllow] = useState(0);
  const [level, setLevel] = useState(1);
  const [cells, setCells] = useState<Cell[]>([]);
  const [counts, setCounts] = useState({ known: 0, learning: 0, left: 0 });
  const [heat, setHeat] = useState<number[]>([]);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const [d, a] = await Promise.all([dueCards(uid, 200), newAllowance(uid, isPro)]);
      setDue(d.length);
      setAllow(a);
      setNews(await nextNewChars(uid, Math.max(a, 5), isPro));
      const { data: act } = await supabase().from('daily_activity').select('day, reviews, new_items, feed_cards').eq('user_id', uid)
        .gte('day', new Date(Date.now() - 84 * 86400000).toISOString().slice(0, 10));
      const byDay = new Map<string, number>((act ?? []).map((r: { day: string; reviews: number; new_items: number; feed_cards: number }) => [r.day, r.reviews + r.new_items + r.feed_cards]));
      setHeat(Array.from({ length: 84 }, (_, i) => byDay.get(new Date(Date.now() - (83 - i) * 86400000 + 7 * 3600000).toISOString().slice(0, 10)) ?? 0));
    })();
  }, [uid, isPro]);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const [chars, cards] = await Promise.all([allCharacters(), myCards(uid)]);
      const st = new Map(cards.filter((c) => c.item_type === 'char').map((c) => [c.item_id, c]));
      const lv = chars.filter((c) => c.level === level);
      const todayIds = new Set(news.map((n) => n.hanzi));
      const out: Cell[] = lv.map((c) => {
        const card = st.get(c.hanzi);
        if (todayIds.has(c.hanzi)) return { ch: c.hanzi, state: 'today' };
        if (!card) return { ch: c.hanzi, state: 'new' };
        return { ch: c.hanzi, state: card.stability >= 21 ? 'known' : 'learning' };
      });
      setCells(out);
      setCounts({ known: out.filter((x) => x.state === 'known').length, learning: out.filter((x) => x.state === 'learning').length, left: out.filter((x) => x.state === 'new' || x.state === 'today').length });
    })();
  }, [uid, level, news]);

  const mins = Math.round(((due ?? 0) * 15 + Math.min(allow, 5) * 100) / 60);

  return (
    <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
      <div className="col grow" style={{ gap: 18, minWidth: 320 }}>
        <div>
          <div className="muted" style={{ fontSize: 14 }}>{scholarTitle(level)} · HSK {level}{isPro ? ' · Pro' : ''}</div>
          <h1 style={{ margin: '2px 0 0', fontSize: 28 }}>Chào {name}, hôm nay học khoảng {Math.max(mins, 3)} phút</h1>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
          <Link href="/on-tap" style={{ borderRadius: 18, background: 'var(--ink)', color: 'var(--paper)', padding: 20, textDecoration: 'none' }} className="col">
            <span style={{ fontSize: 13, color: 'var(--gold)', fontWeight: 700 }}>1 · ÔN TẬP</span>
            <span style={{ fontSize: 34, fontWeight: 700 }}>{due ?? '...'} thẻ</span>
            <span style={{ fontSize: 14, color: '#cbbfaf' }}>{due ? `khoảng ${Math.max(1, Math.round(due / 4))} phút · gõ pinyin` : 'Hết thẻ đến hạn, quay lại sau'}</span>
            {due ? <span className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>Bắt đầu ôn</span> : null}
          </Link>
          <div className="box col" style={{ padding: 20 }}>
            <span style={{ fontSize: 13, color: 'var(--seal)', fontWeight: 700 }}>2 · CHỮ MỚI</span>
            <span className="han" style={{ fontSize: 34, fontWeight: 700, display: 'flex', gap: 6 }}>
              {news.slice(0, 5).map((c, i) => <span key={c.hanzi} style={{ color: i ? 'var(--mute)' : 'var(--ink)' }}>{c.hanzi}</span>)}
            </span>
            <span style={{ fontSize: 14, color: 'var(--ink-2)' }}>{allow > 0 ? `Còn ${allow} chữ mới hôm nay` : isPro ? 'Đủ chữ mới hôm nay' : 'Hết 5 chữ miễn phí hôm nay'}</span>
            {news[0] && allow > 0 ? <Link className="btn btn-soft" style={{ alignSelf: 'flex-start' }} href={`/hoc/${encodeURIComponent(news[0].hanzi)}`}>Học {news[0].hanzi}</Link>
              : !isPro && <Link className="btn btn-soft" style={{ alignSelf: 'flex-start' }} href="/pro">Mở thêm chữ</Link>}
          </div>
          <Link href="/lop" className="box col" style={{ padding: 20, textDecoration: 'none' }}>
            <span style={{ fontSize: 13, color: 'var(--teal)', fontWeight: 700 }}>3 · LỚP HỌC</span>
            <span style={{ fontSize: 18, fontWeight: 700 }}>Lớp của người dạy trên Xiu</span>
            <span style={{ fontSize: 14, color: 'var(--ink-2)' }}>Video ngắn, thẻ ôn tự vào lịch của bạn</span>
          </Link>
        </div>
        <section className="box col" style={{ padding: 20 }}>
          <div className="row">
            <h2 style={{ margin: 0, fontSize: 18 }} className="grow">Con đường HSK {level}</h2>
            <div className="row" style={{ gap: 4, padding: 3, borderRadius: 10, background: 'var(--paper-2)' }} role="tablist">
              {[1, 2].map((l) => (
                <button key={l} role="tab" aria-selected={level === l} onClick={() => setLevel(l)} style={{ height: 30, padding: '0 12px', border: 0, borderRadius: 8, background: level === l ? 'var(--card)' : 'transparent', fontWeight: 600, cursor: 'pointer' }}>HSK {l}</button>
              ))}
            </div>
          </div>
          <div className="row muted" style={{ fontSize: 13, gap: 18 }}>
            <span><b style={{ color: 'var(--ink)' }}>{counts.known}</b> chữ đã thuộc</span>
            <span><b style={{ color: 'var(--ink)' }}>{counts.learning}</b> đang học</span>
            <span><b style={{ color: 'var(--ink)' }}>{counts.left}</b> chưa học</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(34px, 1fr))', gap: 6 }}>
            {cells.map((c) => (
              <Link key={c.ch} href={`/hoc/${encodeURIComponent(c.ch)}`} className="han" title={c.ch} style={{
                aspectRatio: '1', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 17, textDecoration: 'none',
                background: c.state === 'known' ? 'var(--seal)' : c.state === 'learning' ? 'var(--warn-soft)' : 'var(--paper)',
                color: c.state === 'known' ? '#fff6ee' : c.state === 'learning' ? 'var(--warn)' : '#b7aa97',
                boxShadow: c.state === 'today' ? 'inset 0 0 0 2px var(--seal)' : 'none',
              }}>{c.ch}</Link>
            ))}
          </div>
        </section>
      </div>
      <aside className="col" style={{ width: 320, flex: 'none', gap: 14 }}>
        <Link href="/chuoi" className="box row" style={{ padding: 16, textDecoration: 'none' }}>
          <Flame size={40} />
          <div className="grow"><div style={{ fontSize: 22, fontWeight: 700 }}>{streak} ngày</div><div className="muted" style={{ fontSize: 13 }}>Xong ôn tập hoặc lướt 5 thẻ là giữ chuỗi</div></div>
        </Link>
        <div className="box" style={{ padding: 16 }}>
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>12 tuần gần đây</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gridAutoFlow: 'column', gridTemplateRows: 'repeat(7, 14px)', gap: 4 }}>
            {heat.map((v, i) => <span key={i} style={{ borderRadius: 3, background: v === 0 ? 'var(--paper-2)' : v < 10 ? '#f2c9bd' : v < 30 ? 'var(--flame)' : 'var(--seal)' }} />)}
          </div>
        </div>
        <ExamCountdown />
        <Link href="/thu-phong" className="box row" style={{ padding: 16, textDecoration: 'none' }}>
          <Seal ch="书" size={40} bg="var(--teal)" />
          <div><div style={{ fontWeight: 700 }}>Thư phòng</div><div className="muted" style={{ fontSize: 13 }}>Học nhóm 3 đến 5 người, giữ chuỗi cùng nhau</div></div>
        </Link>
      </aside>
    </div>
  );
}

function ExamCountdown() {
  const { profile } = useAuth();
  if (!profile?.exam_date) {
    return <Link href="/toi#ngay-thi" className="box col" style={{ padding: 16, gap: 4, textDecoration: 'none' }}><b>Bạn sắp thi HSK?</b><span className="muted" style={{ fontSize: 13 }}>Đặt ngày thi để Xiu đếm ngược cùng bạn.</span></Link>;
  }
  const exam = new Date(profile.exam_date + 'T00:00:00+07:00');
  const days = Math.ceil((exam.getTime() - Date.now()) / 86400000);
  if (days < 0) return null;
  return (
    <Link href="/toi#ngay-thi" className="box col" style={{ padding: 16, gap: 6, textDecoration: 'none' }}>
      <div style={{ fontSize: 14, fontWeight: 700 }}>Ngày thi HSK · {exam.toLocaleDateString('vi-VN')}</div>
      <div style={{ fontSize: 30, fontWeight: 700, color: 'var(--seal)' }}>{days === 0 ? 'Hôm nay! Cố lên' : `còn ${days} ngày`}</div>
    </Link>
  );
}

function Landing() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="col" style={{ maxWidth: 560, gap: 18, textAlign: 'center', alignItems: 'center' }}>
        <Seal ch="秀" size={84} />
        <h1 style={{ fontSize: 44, margin: 0 }}>Xiu</h1>
        <p className="poem" style={{ fontSize: 26, margin: 0 }}>Tiếng Trung, kiểu người Việt.</p>
        <p className="muted" style={{ fontSize: 16, lineHeight: 1.6, margin: 0 }}>
          Học chữ Hán qua bộ phận, âm và câu nhớ lục bát. Ôn tập đúng lúc sắp quên. Lướt như mạng xã hội, giữ chuỗi cùng bạn bè. HSK 1 đến 9.
        </p>
        <div className="row"><Link className="btn btn-primary" href="/dang-nhap">Bắt đầu miễn phí</Link><Link className="btn btn-soft" href="/lop">Xem lớp học</Link></div>
      </div>
    </div>
  );
}
