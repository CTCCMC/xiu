'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { Character, Post, Word } from '@xiu/core';
import { Rating, mainMeaning, ownScene, ownStory, sceneLine, transferChip } from '@xiu/core';
import { Shell } from '@/components/Shell';
import { StrokeChar } from '@/components/StrokeChar';
import { useAuth } from '@/lib/auth';
import { speak } from '@/lib/speech';
import { charMap, gradeItem, myCast, myMnemonic, newAllowance, nextNewChars, wordsFor } from '@/lib/data';
import { TravelBar } from '@/components/motion';

const STEPS = ['1 · Bộ phận', '2 · Âm', '3 · Câu nhớ', '4 · Từ và câu'];


export default function LessonPage() {
  const { hanzi: raw } = useParams<{ hanzi: string }>();
  const hanzi = decodeURIComponent(raw);
  const router = useRouter();
  const { session, isPro } = useAuth();
  const uid = session?.user.id;
  const [ch, setCh] = useState<Character | null>(null);
  const [words, setWords] = useState<Word[]>([]);
  const [mn, setMn] = useState<Post | null>(null);
  const [mine, setMine] = useState<Record<string, string>>({});
  const [step, setStep] = useState(1);
  const [replay, setReplay] = useState(0);
  const [done, setDone] = useState(false);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    (async () => {
      const m = await charMap();
      const c = m.get(hanzi) ?? null;
      setCh(c);
      setWords(await wordsFor(hanzi));
      if (uid) { setMn(await myMnemonic(uid, hanzi)); setMine(await myCast(uid)); }
      if (c && !isPro && c.level > 1) setLocked(true);
    })();
  }, [hanzi, uid, isPro]);

  // The sound plays the moment the Âm step opens. It is called from the click or key that opened the
  // step, because phone browsers only let a page speak in answer to the learner's own action.
  function goStep(n: number) {
    const next = Math.max(1, Math.min(4, n));
    setStep(next);
    if (next === 2 && ch) speak(ch.hanzi);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') goStep(step + 1);
      if (e.key === 'ArrowLeft') goStep(step - 1);
      if (e.key.toLowerCase() === 'p') speak(hanzi);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  async function finish() {
    if (!uid || !ch) return;
    const allow = await newAllowance(uid, isPro);
    if (allow <= 0) { router.push('/pro?ly-do=chu-moi'); return; }
    await gradeItem(uid, 'char', ch.hanzi, Rating.Good as 3, { mode: 'lesson', isNew: true });
    setDone(true);
    const next = await nextNewChars(uid, 1, isPro);
    setTimeout(() => router.push(next[0] ? `/hoc/${encodeURIComponent(next[0].hanzi)}` : '/'), 900);
  }

  if (!ch) return <Shell><p className="muted">Đang tải...</p></Shell>;
  if (locked) return (
    <Shell>
      <div className="box col" style={{ padding: 28, maxWidth: 520, marginTop: 40 }}>
        <h1 style={{ margin: 0 }}>{ch.hanzi} thuộc HSK {ch.level}</h1>
        <p className="muted">Bản miễn phí gồm HSK 1 và ôn tập không giới hạn. Pro mở HSK 2 đến 9.</p>
        <Link className="btn btn-primary" href="/pro">Dùng thử Pro 7 ngày</Link>
      </div>
    </Shell>
  );

  const sc = ownScene(ch.scene, mine);
  const story = ownStory(ch.story, ch.scene, mine);
  return (
    <Shell>
      <div className="page page-wide">
        <div className="row">
          <Link href="/" className="muted" style={{ textDecoration: 'none' }}>Học</Link><span className="muted">/</span>
          <span style={{ fontWeight: 600 }}>HSK {ch.level} · chữ thứ {ch.ord}</span>
          {ch.status === 'draft' && <span className="chip chip-warn">Nội dung nháp</span>}
          <div className="grow" style={{ margin: '0 12px' }}><TravelBar share={step / 4} height={6} interactive={false} /></div>
        </div>
        <div className="seg" role="tablist" style={{ alignSelf: 'flex-start' }}>
          {STEPS.map((l, i) => (
            <button key={l} role="tab" aria-selected={step === i + 1} onClick={() => goStep(i + 1)}
              style={i + 1 < step && step !== i + 1 ? { color: 'var(--seal)' } : undefined}>{i + 1 < step ? '✓ ' : ''}{l}</button>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', gap: 24 }}>
          <section className="box col" style={{ alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <StrokeChar hanzi={ch.hanzi} size={300} replayKey={replay} />
            <div style={{ fontSize: 34, fontWeight: 700 }}>{ch.pinyin}</div>
            <div style={{ fontSize: 16, color: 'var(--ink-2)' }}>{ch.hanviet} · {mainMeaning(ch)}</div>
            <div className="row">
              <button className="btn btn-soft" onClick={() => setReplay((r) => r + 1)}>Vẽ lại nét</button>
              <button className="btn btn-soft" onClick={() => speak(ch.hanzi)}>Nghe ▶</button>
            </div>
          </section>
          <section className="box col" style={{ padding: '26px 28px', gap: 16 }}>
            {step === 1 && (
              <>
                <h2 className="section-title" style={{ fontSize: 20 }}>Bộ phận: {ch.hanzi}{ch.components.length ? ' = ' + ch.components.map((c) => c.glyph).join(' + ') : ''}</h2>
                {ch.components.length ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                    {ch.components.map((c) => (
                      <div key={c.glyph} className="row" style={{ padding: 16, borderRadius: 14, background: 'var(--paper)' }}>
                        <span className="han" style={{ fontSize: 52 }}>{c.glyph}</span>
                        <div style={{ fontSize: 17, fontWeight: 700 }}>{c.name ?? 'chưa đặt tên'}</div>
                      </div>
                    ))}
                  </div>
                ) : <p className="muted">Chữ này là một hình đơn, không tách nhỏ hơn. Nhớ nguyên hình.</p>}
              </>
            )}
            {step === 2 && sc && (
              <>
                <h2 className="section-title" style={{ fontSize: 20 }}>Âm: {ch.pinyin} = {sc.person} + {sc.place} + {sc.spot?.toLowerCase()}</h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
                  <Tile label={`Phụ âm đầu ${sc.initial || '(không có)'}`} value={sc.person ?? ''} />
                  <Tile label={`Vần ${sc.final}`} value={sc.place ?? ''} />
                  <Tile label={`Thanh ${sc.tone === 5 ? 'nhẹ' : sc.tone}`} value={sc.spot ?? ''} />
                </div>
                <p className="muted" style={{ margin: 0 }}>Cảnh để nhớ: <b style={{ color: 'var(--ink)' }}>{sceneLine(sc)}</b>.</p>
              </>
            )}
            {step === 3 && (
              <>
                <h2 className="section-title" style={{ fontSize: 20 }}>Câu nhớ</h2>
                {mn ? (
                  <>
                    {mn.lines?.length ? <p className="poem" style={{ fontSize: 28, lineHeight: 1.35, margin: 0 }}>{mn.lines[0]}<br />{mn.lines[1]}</p>
                      : <p style={{ fontSize: 18, lineHeight: 1.5, margin: 0 }}>{mn.body}</p>}
                    <div className="muted" style={{ fontSize: 13 }}>của @{mn.author?.handle} · {mn.like_count} thích</div>
                  </>
                ) : story ? (
                  <>
                    <p style={{ fontSize: 20, lineHeight: 1.5, margin: 0 }}>{story}</p>
                    <div className="muted" style={{ fontSize: 13 }}>
                      Câu của Xiu{ch.story_status !== 'approved' ? ' · bản nháp' : ''}. Câu bạn tự viết sẽ nhớ lâu hơn.
                    </div>
                  </>
                ) : <p className="muted">Chưa có câu nhớ cho {ch.hanzi}. Bạn viết câu đầu tiên nhé.</p>}
                <div className="row">
                  <Link className="btn btn-soft" href={`/cau-nho/viet?chu=${encodeURIComponent(ch.hanzi)}`}>Viết câu của bạn</Link>
                  <Link className="btn btn-soft" href={`/cau-nho?chu=${encodeURIComponent(ch.hanzi)}`}>Xem các câu khác</Link>
                </div>
              </>
            )}
            {step === 4 && (
              <>
                <h2 className="section-title" style={{ fontSize: 20 }}>Từ và câu</h2>
                {words.length ? words.map((w) => (
                  <div key={w.word} className="row" style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--paper)' }}>
                    <span className="han" style={{ fontSize: 26, width: 90 }}>{w.word}</span>
                    <div className="grow"><div style={{ fontWeight: 700 }}>{w.pinyin} · {w.hanviet}</div><div className="muted" style={{ fontSize: 13 }}>{w.meaning}</div></div>
                    {(() => { const t = transferChip(w.transfer); return t && <span className={'chip' + (t.tone === 'plain' ? '' : ' chip-' + t.tone)} title={t.tip} style={{ whiteSpace: 'nowrap', cursor: 'help' }}>{t.label}</span>; })()}
                  </div>
                )) : <p className="muted">Chưa có từ ghép HSK 1 đến 2 cho chữ này.</p>}
              </>
            )}
            <div className="actions" style={{ marginTop: 'auto' }}>
              <span className="muted grow desk-only" style={{ fontSize: 12 }}><kbd>←</kbd> <kbd>→</kbd> chuyển bước · <kbd>P</kbd> nghe</span>
              {step < 4 ? <button className="btn btn-primary btn-lg" onClick={() => goStep(step + 1)}>Tiếp →</button>
                : <button className={'btn btn-primary btn-lg' + (done ? ' stamp' : '')} onClick={finish} disabled={done}>{done ? '已 Đã thêm vào ôn tập' : 'Xong, thêm vào ôn tập'}</button>}
            </div>
          </section>
        </div>
      </div>
    </Shell>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ padding: 16, borderRadius: 14, background: 'var(--paper)' }}>
      <div className="muted" style={{ fontSize: 13 }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700 }}>{value}</div>
    </div>
  );
}
