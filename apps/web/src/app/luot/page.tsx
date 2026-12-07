'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { CardRow, Character, FeedCard, Post } from '@xiu/core';
import { buildFeed, pinyinMatches } from '@xiu/core';
import { Shell, Seal } from '@/components/Shell';
import { StrokeChar } from '@/components/StrokeChar';
import { useAuth } from '@/lib/auth';
import { bumpFeed, charMap, dueCards, feedPosts, gradeItem, myDownvotes, myLikes, newAllowance, nextNewChars, report, toggleDownvote, toggleLike } from '@/lib/data';
import { PostMedia } from '@/components/PostMedia';
import { ToneVoteButton } from '@/components/Extras';
import { dailyPick, nextLive } from '@/lib/more';
import { speak } from '@/lib/speech';

export default function FeedPage() {
  const { session, isPro } = useAuth();
  const uid = session?.user.id;
  const [cards, setCards] = useState<FeedCard[] | null>(null);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [down, setDown] = useState<Set<string>>(new Set());
  const seen = useRef(new Set<number>());
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const [m, due, allow, posts, daily, live] = await Promise.all([charMap(), dueCards(uid, 20), newAllowance(uid, isPro), feedPosts(40), dailyPick().catch(() => null), nextLive().catch(() => null)]);
      const news = await nextNewChars(uid, Math.max(allow, 0), isPro);
      const created = new Date(session!.user.created_at).getTime();
      const feed = buildFeed({
        due: due.filter((d) => d.item_type === 'char'), newChars: news,
        posts: posts.filter((p) => !p.class_id), creatorPosts: posts.filter((p) => !!p.class_id),
        friendEvents: [], charByHanzi: m, isPro, newLeftToday: allow, daysSinceInstall: (Date.now() - created) / 86400000,
        daily, liveStartsAt: live,
      });
      setCards(feed);
      setLiked(await myLikes(uid, posts.map((p) => p.id)));
      setDown(await myDownvotes(uid, posts.map((p) => p.id)));
    })();
  }, [uid, isPro, session]);

  // Count a feed card as seen when it snaps into view (5 cards keep the streak).
  useEffect(() => {
    const el = box.current;
    if (!el || !cards) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const i = Number((e.target as HTMLElement).dataset.i);
        if (e.isIntersecting && !seen.current.has(i)) { seen.current.add(i); bumpFeed(1); }
      }
    }, { root: el, threshold: 0.7 });
    el.querySelectorAll('[data-i]').forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [cards]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const el = box.current;
      if (!el) return;
      if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); el.scrollBy({ top: el.clientHeight }); }
      if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); el.scrollBy({ top: -el.clientHeight }); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <Shell>
      {cards === null ? <p className="muted">Đang chuẩn bị feed...</p> : (
        <div ref={box} className="feed" style={{ margin: '-26px -32px -60px' }}>
          {cards.map((c, i) => (
            <div className="feed-card" key={i} data-i={i}>
              <div className="feed-inner">
                <CardView c={c} uid={uid!} liked={liked} setLiked={setLiked} down={down} setDown={setDown} />
              </div>
            </div>
          ))}
          <div className="feed-card"><div className="feed-inner box col" style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 24 }}>
            <span className="seal stamp" style={{ width: 80, height: 80, fontSize: 40 }}>完</span>
            <h2>Hết feed hôm nay</h2>
            <p className="muted">Ôn tập luôn mở. Viết một câu nhớ cho chữ bạn vừa học?</p>
            <Link className="btn btn-primary" href="/cau-nho/viet">Viết câu nhớ</Link>
          </div></div>
        </div>
      )}
    </Shell>
  );
}

function CardView({ c, uid, liked, setLiked, down, setDown }: { c: FeedCard; uid: string; liked: Set<string>; setLiked: (s: Set<string>) => void; down: Set<string>; setDown: (s: Set<string>) => void }) {
  switch (c.type) {
    case 'new': return <NewChar ch={c.char} uid={uid} />;
    case 'tone': return <ToneQuiz ch={c.char} />;
    case 'review': return <ReviewCard card={c.card} ch={c.char} uid={uid} />;
    case 'post': case 'creator': return <PostCard post={c.post} uid={uid} liked={liked} setLiked={setLiked} down={down} setDown={setDown} />;
    case 'read': return <ReadCard />;
    case 'friend': return <div className="box col" style={{ height: '100%', alignItems: 'center', justifyContent: 'center' }}><Seal ch={c.seal} size={90} /><h2>{c.text}</h2></div>;
    case 'sponsor': return <Sponsor />;
    case 'paywall': return <Paywall />;
    case 'best': return <div style={{ height: '100%', position: 'relative' }}><span className="chip chip-seal" style={{ position: 'absolute', top: 20, right: 20, zIndex: 2 }}>Câu nhớ hay nhất hôm qua</span><PostCard post={c.post} uid={uid} liked={liked} setLiked={setLiked} down={down} setDown={setDown} /></div>;
    case 'wotd': return (
      <div className="col" style={{ height: '100%', alignItems: 'center', justifyContent: 'center', gap: 12, background: 'var(--ink)', color: 'var(--paper)', padding: 30 }}>
        <span className="chip chip-seal">Từ của ngày</span>
        <div className="han" style={{ fontSize: 96 }}>{c.word.word}</div>
        <b style={{ fontSize: 26 }}>{c.word.pinyin}</b>
        <span style={{ fontSize: 18, opacity: 0.85 }}>{c.word.hanviet} · {c.word.meaning}</span>
        <button className="btn btn-soft" onClick={(e) => { e.stopPropagation(); speak(c.word.word); }}>🔊 Nghe</button>
      </div>
    );
    case 'live': return (
      <div className="col" style={{ height: '100%', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 30, textAlign: 'center' }}>
        <span className="chip chip-seal">Phòng thi Live</span>
        <h2 style={{ margin: 0, fontSize: 30 }}>Tối nay 20:00, 30 câu, 10 phút</h2>
        <p className="muted" style={{ margin: 0 }}>Đấu nhanh với tối đa 50 người. Đúng và nhanh thì lên Bảng vàng.</p>
        <Link href="/phong-thi" className="btn btn-primary">Vào phòng</Link>
      </div>
    );
  }
}

function NewChar({ ch, uid }: { ch: Character; uid: string }) {
  const [added, setAdded] = useState(false);
  const [replay, setReplay] = useState(0);
  return (
    <div style={{ height: '100%', background: 'var(--paper)', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '60px 24px 24px', gap: 10 }}>
      <span className="chip">Chữ mới · HSK {ch.level}</span>
      <div onClick={() => setReplay((r) => r + 1)} style={{ cursor: 'pointer' }}><StrokeChar hanzi={ch.hanzi} size={230} replayKey={replay} /></div>
      <div className="rise" style={{ textAlign: 'center' }}><div style={{ fontSize: 30, fontWeight: 700 }}>{ch.pinyin} · {ch.hanviet}</div><div className="muted">{ch.meaning?.split(' / ').slice(0, 2).join(', ')}</div></div>
      {ch.scene && <div className="muted" style={{ fontSize: 14 }}>{ch.scene.person} ở {ch.scene.spot?.toLowerCase()} {ch.scene.place?.toLowerCase()}</div>}
      <div className="row" style={{ marginTop: 'auto' }}>
        <button className="btn btn-soft" onClick={() => speak(ch.hanzi)}>Nghe</button>
        <Link className="btn btn-soft" href={`/hoc/${encodeURIComponent(ch.hanzi)}`}>Học kỹ</Link>
        <button className={'btn btn-primary' + (added ? ' stamp' : '')} disabled={added} onClick={async () => { await gradeItem(uid, 'char', ch.hanzi, 3, { mode: 'feed', isNew: true }); setAdded(true); }}>{added ? 'Đã thêm' : 'Thêm vào ôn tập'}</button>
      </div>
    </div>
  );
}

function ToneQuiz({ ch }: { ch: Character }) {
  const [pick, setPick] = useState<number | null>(null);
  const right = ch.scene?.tone ?? 5;
  const opts = [[1, 'trên'], [2, 'lên'], [3, 'dưới'], [4, 'xuống']] as const;
  return (
    <div style={{ height: '100%', background: 'var(--card)', padding: '110px 24px 24px', position: 'relative' }}>
      {pick === right && <span className="seal stamp" style={{ position: 'absolute', right: 30, top: 120, width: 90, height: 90, fontSize: 38 }}>對</span>}
      <div className="muted" style={{ fontSize: 13, fontWeight: 700, letterSpacing: '.08em' }}>THANH ĐIỆU</div>
      <div className="han" style={{ fontSize: 120, lineHeight: 1.1 }}>{ch.hanzi}</div>
      <div style={{ fontSize: 18 }}>{ch.scene?.person} ngồi ở đâu?</div>
      <div key={pick ?? 0} className={pick !== null && pick !== right ? 'shake' : ''} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 22 }}>
        {opts.map(([t, label]) => (
          <button key={t} onClick={() => { setPick(t); speak(ch.hanzi); }} className="btn" style={{ height: 62, fontSize: 17,
            background: pick === t ? (t === right ? 'var(--teal-soft)' : 'var(--warn-soft)') : 'var(--paper-2)', color: pick === t ? (t === right ? 'var(--teal)' : 'var(--warn)') : 'var(--ink)' }}>{label}</button>
        ))}
      </div>
      <div style={{ marginTop: 16, fontSize: 15, color: pick === right ? 'var(--teal)' : 'var(--warn)' }}>
        {pick === null ? '' : pick === right ? `Đúng rồi: ${ch.pinyin}. Lướt tiếp nhé.` : `Chưa đúng. ${ch.scene?.person} ở ${ch.scene?.spot?.toLowerCase()} ${ch.scene?.place?.toLowerCase()}.`}
      </div>
    </div>
  );
}

function ReviewCard({ card, ch, uid }: { card: CardRow; ch?: Character; uid: string }) {
  const [val, setVal] = useState('');
  const [res, setRes] = useState<null | boolean>(null);
  if (!ch) return null;
  return (
    <div style={{ height: '100%', background: 'var(--ink)', color: '#f1e9dd', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
      <span className="chip" style={{ background: 'rgba(255,253,248,.12)', color: '#f1e9dd' }}>Ôn tập · gõ pinyin</span>
      <div className="han" style={{ fontSize: 140 }}>{ch.hanzi}</div>
      <form onSubmit={async (e) => {
        e.preventDefault();
        const ok = pinyinMatches(val, ch.pinyin).ok;
        setRes(ok);
        speak(ch.hanzi);
        await gradeItem(uid, 'char', card.item_id, ok ? 3 : 1, { mode: 'feed', answer: val, correct: ok });
      }}>
        <input value={val} onChange={(e) => setVal(e.target.value)} disabled={res !== null} placeholder="pinyin" className="input" style={{ width: 240, textAlign: 'center', fontSize: 20, background: '#2a241f', color: '#f1e9dd', border: '1px solid #3a3129' }} />
      </form>
      {res !== null && <div style={{ fontSize: 18, color: res ? '#7fd1c4' : 'var(--gold)' }}>{res ? 'Đúng' : 'Đáp án'}: {ch.pinyin} · {ch.hanviet}</div>}
    </div>
  );
}

function PostCard({ post, uid, liked, setLiked, down, setDown }: { post: Post; uid: string; liked: Set<string>; setLiked: (s: Set<string>) => void; down: Set<string>; setDown: (s: Set<string>) => void }) {
  const isDown = down.has(post.id);
  const [reported, setReported] = useState(false);
  const [toneOn, setToneOn] = useState(false);
  const isLiked = liked.has(post.id);
  const [count, setCount] = useState(post.like_count);
  const [burst, setBurst] = useState(0);
  const last = useRef(0);
  async function like(force?: boolean) {
    if (isLiked && force) { setBurst((b) => b + 1); return; }
    const s = new Set(liked);
    if (isLiked) { s.delete(post.id); setCount((n) => n - 1); } else { s.add(post.id); setCount((n) => n + 1); setBurst((b) => b + 1); }
    setLiked(s);
    await toggleLike(uid, post.id, isLiked);
  }
  return (
    <div onClick={() => { const n = Date.now(); if (n - last.current < 320) like(true); last.current = n; }}
      style={{ height: '100%', background: post.kind === 'video' ? 'linear-gradient(170deg,#3a3129,#1f1a16)' : 'var(--paper-2)', color: post.kind === 'video' ? '#f6f1e7' : 'var(--ink)', padding: '90px 90px 30px 26px', position: 'relative' }}>
      {burst > 0 && <span key={burst} style={{ position: 'absolute', left: '50%', top: '42%', width: 150, height: 150, margin: '-75px 0 0 -75px', borderRadius: '50%', background: 'var(--seal)', animation: 'blot .7s cubic-bezier(.2,.9,.3,1) both', pointerEvents: 'none' }} />}
      <span className="chip">{post.promo ? 'Quảng bá lớp học' : post.kind === 'lesson' ? 'Bài mini' : post.hanzi ? `Câu nhớ cho ${post.hanzi}` : 'Bài đăng'}{post.is_lucbat ? ' · Chuẩn lục bát' : ''}</span>
      {post.hanzi && <div className="han" style={{ fontSize: 110, margin: '20px 0 10px' }}>{post.hanzi}</div>}
      {post.lines?.length ? <p className="poem" style={{ fontSize: 26, lineHeight: 1.35 }}>{post.lines[0]}<br />{post.lines[1]}</p> : post.body && <p style={{ fontSize: 18, lineHeight: 1.5 }}>{post.body}</p>}
      <PostMedia post={post} inFeed />
      {post.kind === 'voice' && <div style={{ marginTop: 8 }}><ToneVoteButton post={post} on={toneOn} onChange={setToneOn} /></div>}
      {post.url && <a href={post.url} target="_blank" rel="noopener noreferrer nofollow" className="chip" onClick={(e) => e.stopPropagation()}>Mở link ↗</a>}
      <div style={{ position: 'absolute', left: 26, right: 90, bottom: 30, fontSize: 15 }}><Link href={`/cau-nho/${post.id}`} onClick={(e) => e.stopPropagation()}><b>@{post.author?.handle}</b></Link></div>
      <div className="col" style={{ position: 'absolute', right: 14, bottom: 110, alignItems: 'center', gap: 16, fontSize: 12, fontWeight: 600 }}>
        <button onClick={(e) => { e.stopPropagation(); like(); }} aria-label="Thích" className="btn" style={{ width: 52, height: 52, borderRadius: '50%', background: isLiked ? 'var(--seal)' : 'var(--card)', color: isLiked ? '#fff6ee' : 'var(--ink)' }}>♥</button>{count}
        <Link href={`/cau-nho/${post.id}`} onClick={(e) => e.stopPropagation()} className="btn" style={{ width: 52, height: 52, borderRadius: '50%', background: 'var(--card)', color: 'var(--ink)' }} aria-label="Bình luận">评</Link>{post.comment_count}
        <Link href={`/cau-nho/viet?chu=${encodeURIComponent(post.hanzi ?? '')}&remix=${post.id}`} onClick={(e) => e.stopPropagation()} className="btn" style={{ width: 52, height: 52, borderRadius: '50%', background: 'var(--card)', color: 'var(--ink)' }} aria-label="Viết phiên bản">写</Link>Viết
        <button onClick={(e) => {
          e.stopPropagation();
          const url = `${location.origin}/cau-nho/${post.id}`;
          if (navigator.share) navigator.share({ title: 'Xiu', text: post.lines?.join(' / ') ?? post.body ?? 'Câu nhớ trên Xiu', url }).catch(() => {});
          else navigator.clipboard?.writeText(url);
        }} aria-label="Chia sẻ" className="btn" style={{ width: 52, height: 52, borderRadius: '50%', background: 'var(--card)', color: 'var(--ink)' }}>↗</button>Chia sẻ
        <button onClick={async (e) => { e.stopPropagation(); const s = new Set(down); if (isDown) s.delete(post.id); else s.add(post.id); setDown(s); await toggleDownvote(uid, post.id, isDown); }}
          aria-label="Không hữu ích" title="Không hữu ích" className="btn" style={{ width: 52, height: 52, borderRadius: '50%', background: isDown ? 'var(--ink)' : 'var(--card)', color: isDown ? 'var(--paper)' : 'var(--ink)' }}>▼</button>Không hợp
        <button onClick={async (e) => { e.stopPropagation(); if (reported) return; await report(uid, 'post', post.id, 'user_report'); setReported(true); }}
          aria-label="Báo cáo" className="btn" style={{ width: 52, height: 52, borderRadius: '50%', background: 'var(--card)', color: reported ? 'var(--seal)' : 'var(--ink)' }}>⚑</button>{reported ? 'Đã báo' : 'Báo cáo'}
      </div>
    </div>
  );
}

function ReadCard() {
  return (
    <div style={{ height: '100%', background: 'var(--paper)', padding: '120px 30px 30px' }}>
      <h2 className="poem" style={{ fontSize: 34, fontStyle: 'normal', fontWeight: 600 }}>Tết nhà tôi</h2>
      <p className="han" style={{ fontSize: 27, lineHeight: 1.65 }}>今天是春节。我和家人一起吃饭。妈妈做的饭很好吃。</p>
      <span className="chip chip-teal">Đọc ngắn</span>
      <p className="muted">Hôm nay là Tết. Tôi ăn cơm cùng gia đình. Cơm mẹ nấu rất ngon.</p>
      <button className="btn btn-dark" onClick={() => speak('今天是春节。我和家人一起吃饭。妈妈做的饭很好吃。', 0.75)}>Nghe cả bài</button>
    </div>
  );
}

function Sponsor() {
  return (
    <div style={{ height: '100%', background: 'var(--paper-2)', padding: '120px 24px 24px' }} aria-label="Nội dung tài trợ">
      <div className="box" style={{ overflow: 'hidden' }}>
        <div style={{ height: 200, background: 'linear-gradient(160deg,#0f766e,#1f1a16)', color: '#f6f1e7', padding: 18, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
          <span className="han" style={{ fontSize: 40, fontWeight: 700 }}>留学</span><span>liúxué · lưu học · du học</span>
        </div>
        <div style={{ padding: 18 }}><b>Chỗ cho đối tác tài trợ</b><p className="muted">Trung tâm, luyện thi, du học. Thẻ này chỉ hiện với tài khoản miễn phí.</p></div>
      </div>
      <span className="chip" style={{ marginTop: 14 }}>Tài trợ · Pro không có quảng cáo</span>
    </div>
  );
}

function Paywall() {
  return (
    <div className="col" style={{ height: '100%', background: 'var(--paper)', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 24 }}>
      <h2 style={{ margin: 0 }}>Hết 5 chữ mới miễn phí hôm nay</h2>
      <p className="muted" style={{ maxWidth: 300 }}>Trên app Xiu, xem 1 quảng cáo ngắn để mở thêm 5 chữ. Hoặc thử Pro để mở HSK 2 đến 9, không quảng cáo.</p>
      <Link className="btn btn-primary" style={{ width: 290 }} href="/pro">Dùng thử Pro 7 ngày</Link>
      <span className="muted" style={{ fontSize: 12 }}>Ôn tập luôn miễn phí.</span>
    </div>
  );
}
