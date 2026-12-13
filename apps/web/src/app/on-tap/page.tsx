'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CardRow, Character, Grade } from '@xiu/core';
import { GRADES, autoGrade, mainMeaning, meaningMatches, ownScene, ownStory, pinyinMatches, previewIntervals, sceneLine } from '@xiu/core';
import type { AutoGrade } from '@xiu/core';
import { Shell } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { charMap, dueCards, gradeItem, myCast, myMnemonic, usualMs } from '@/lib/data';
import { speak } from '@/lib/speech';
import { RollingNumber, TravelBar } from '@/components/motion';

type Mode = 'py' | 'hv' | 'nghia';
const MODES: { id: Mode; label: string; prompt: string; ph: string }[] = [
  { id: 'py', label: 'Gõ pinyin', prompt: 'GÕ PINYIN KÈM THANH', ph: 'ví dụ kao3 hoặc kǎo' },
  { id: 'hv', label: 'Gõ Hán Việt', prompt: 'GÕ ÂM HÁN VIỆT', ph: 'không cần dấu' },
  { id: 'nghia', label: 'Gõ nghĩa', prompt: 'GÕ NGHĨA TIẾNG VIỆT', ph: 'nghĩa chính' },
];

export default function ReviewPage() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [queue, setQueue] = useState<CardRow[] | null>(null);
  const [chars, setChars] = useState<Map<string, Character>>(new Map());
  const [idx, setIdx] = useState(0);
  const [mode, setMode] = useState<Mode>('py');
  const [val, setVal] = useState('');
  const [result, setResult] = useState<null | { ok: boolean; toneOnly: boolean }>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(1);
  const [toneSlip, setToneSlip] = useState(false);
  const [retry, setRetry] = useState(false);
  const [auto, setAuto] = useState<AutoGrade | null>(null);
  const [usual, setUsual] = useState<Record<string, number | null>>({});
  const [mine, setMine] = useState<Record<string, string>>({});
  const firstMs = useRef<number | null>(null);
  const [stats, setStats] = useState({ right: 0, done: 0, toneMix: 0 });
  const [anim, setAnim] = useState(0);
  const started = useRef(Date.now());
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      setChars(await charMap());
      setMine(await myCast(uid));
      setQueue((await dueCards(uid, 100)).filter((c) => c.item_type === 'char'));
    })();
  }, [uid]);

  useEffect(() => {
    if (!uid || mode in usual) return;
    usualMs(uid, mode).then((m) => setUsual((u) => ({ ...u, [mode]: m })));
  }, [uid, mode, usual]);

  const card = queue?.[idx];
  const ch = card ? chars.get(card.item_id) : undefined;
  const intervals = card ? previewIntervals(card) : {};

  const showHint = useCallback(() => {
    if (!ch || !uid || result) return;
    myMnemonic(uid, ch.hanzi).then((p) => setHint(p?.lines?.join(' / ') ?? p?.body ?? ownStory(ch.story, ch.scene, mine)?.replace(/:[^:]*$/, '') ?? (ch.scene ? sceneLine(ownScene(ch.scene, mine)) : 'Chưa có câu nhớ')));
  }, [ch, uid, result, mine]);

  const finishAnswer = useCallback((ok: boolean, revealed: boolean, slip: boolean) => {
    if (!ch || !card) return;
    const ms = firstMs.current ?? Date.now() - started.current;
    setResult({ ok, toneOnly: slip && !ok });
    setAuto(autoGrade({ correct: ok, attempts, hint: !!hint, toneSlip: slip, revealed, ms, usualMs: usual[mode] ?? null, state: card.state }));
    setRetry(false);
    setAnim((a) => a + 1);
    speak(ch.hanzi);
  }, [ch, card, attempts, hint, usual, mode]);

  const check = useCallback(() => {
    if (!ch || result || !val.trim()) return;
    if (firstMs.current === null) firstMs.current = Date.now() - started.current;
    let r = { ok: false, toneOnly: false };
    if (mode === 'py') r = pinyinMatches(val, ch.pinyin);
    else if (mode === 'hv') r = { ok: meaningMatches(val, ch.hanviet ?? ''), toneOnly: false };
    else r = { ok: meaningMatches(val, [ch.meaning, mainMeaning(ch)].filter(Boolean).join(' / ')), toneOnly: false };
    const slip = toneSlip || r.toneOnly;
    if (r.toneOnly) setToneSlip(true);
    // One more try before the answer is shown: retrieving it yourself is what strengthens the memory.
    if (!r.ok && attempts === 1) {
      setAttempts(2);
      setRetry(true);
      setAnim((a) => a + 1);
      setVal('');
      setTimeout(() => input.current?.focus(), 0);
      return;
    }
    finishAnswer(r.ok, false, slip);
  }, [ch, mode, val, result, attempts, toneSlip, finishAnswer]);

  const grade = useCallback(async (g: Grade) => {
    if (!uid || !card || !ch) return;
    const ms = firstMs.current ?? Date.now() - started.current;
    await gradeItem(uid, 'char', card.item_id, g, { mode, answer: val, correct: result?.ok && attempts === 1, ms });
    setStats((s) => ({ right: s.right + (result?.ok ? 1 : 0), done: s.done + 1, toneMix: s.toneMix + (toneSlip ? 1 : 0) }));
    setVal('');
    setResult(null);
    setHint(null);
    setAttempts(1);
    setToneSlip(false);
    setRetry(false);
    setAuto(null);
    firstMs.current = null;
    started.current = Date.now();
    setIdx((i) => i + 1);
    setTimeout(() => input.current?.focus(), 0);
  }, [uid, card, ch, mode, val, result, attempts, toneSlip]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (result && ['1', '2', '3', '4'].includes(e.key)) { e.preventDefault(); grade(Number(e.key) as Grade); }
      if (e.key === 'Enter' && result && auto) { e.preventDefault(); grade(auto.grade); }
      if (!result && e.key.toLowerCase() === 'h' && e.altKey) showHint();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [result, auto, grade, showHint]);

  const m = MODES.find((x) => x.id === mode)!;
  const total = queue?.length ?? 0;

  return (
    <Shell>
      <div className="page">
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <h1 style={{ margin: 0, fontSize: 26 }}>Ôn tập</h1>
          <div className="grow" style={{ minWidth: 120 }}><TravelBar share={total ? idx / total : 0} height={6} interactive={false} /></div>
          <b className="tabular"><RollingNumber value={Math.min(idx + 1, total)} /> / {total}</b>
          <div className="seg" role="tablist">
            {MODES.map((x) => (
              <button key={x.id} role="tab" aria-selected={mode === x.id} onClick={() => { setMode(x.id); setVal(''); setResult(null); setAuto(null); setAttempts(1); setToneSlip(false); setRetry(false); firstMs.current = null; }}>{x.label}</button>
            ))}
          </div>
        </div>

        {queue === null ? <p className="muted">Đang tải thẻ...</p> : !card || !ch ? (
          <div className="box col" style={{ padding: 30, alignItems: 'center', textAlign: 'center' }}>
            <span className="seal stamp" style={{ width: 72, height: 72, fontSize: 36 }}>好</span>
            <h2 style={{ margin: 0 }}>{stats.done ? `Xong ${stats.done} thẻ, đúng ${stats.right}` : 'Không có thẻ nào đến hạn'}</h2>
            <p className="muted">{stats.done ? `Chuỗi ngày hôm nay đã được giữ${stats.toneMix ? `. Bạn nhầm thanh ${stats.toneMix} lần, ôn lại phần thanh điệu nhé.` : '.'}` : 'Học chữ mới hoặc lướt feed để giữ chuỗi hôm nay.'}</p>
            <Link className="btn btn-primary" href="/">Về trang Học</Link>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', gap: 24 }}>
            <section className="box col" style={{ alignItems: 'center', justifyContent: 'center', padding: 30, gap: 18, position: 'relative' }}>
              {result?.ok && <span key={anim} className="seal stamp" style={{ position: 'absolute', right: 28, top: 24, width: 72, height: 72, fontSize: 30 }}>對</span>}
              <div className="muted" style={{ fontSize: 13, fontWeight: 700, letterSpacing: '.08em' }}>{m.prompt}</div>
              <div className="han" style={{ fontSize: 'min(170px, 38vw)', lineHeight: 1 }}>{ch.hanzi}</div>
              {hint && <div className="poem" style={{ fontSize: 18 }}>{hint}</div>}
              <form className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', width: '100%' }} onSubmit={(e) => { e.preventDefault(); if (!result) check(); }}>
                <label style={{ flex: '1 1 220px', maxWidth: 340 }}><span style={{ position: 'absolute', left: -9999 }}>Câu trả lời</span>
                  <input ref={input} autoFocus value={val} onChange={(e) => { setVal(e.target.value); }} placeholder={m.ph} autoComplete="off"
                    key={result ? 'r' + anim : 'q'} className={result && !result.ok ? 'shake' : ''}
                    style={{ width: '100%', height: 60, borderRadius: 14, border: `2px solid ${result ? (result.ok ? 'var(--teal)' : 'var(--gold)') : 'var(--line)'}`, background: result ? (result.ok ? '#eef8f5' : '#fbf4e4') : 'var(--card)', padding: '0 20px', fontSize: 24, fontWeight: 600, textAlign: 'center', outline: 'none' }} />
                </label>
                {!result && <button className="btn btn-dark btn-lg">Kiểm tra ↵</button>}
              </form>
              {!result && (
                <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
                  {retry && <span style={{ color: 'var(--warn)', fontWeight: 700 }}>{toneSlip ? 'Đúng âm, sai thanh. Thử lại một lần.' : 'Chưa đúng. Thử lại một lần.'}</span>}
                  {!hint && <button type="button" className="btn btn-soft" onClick={showHint}>Gợi ý</button>}
                  <button type="button" className="btn btn-soft" onClick={() => finishAnswer(false, true, toneSlip)}>Xem đáp án</button>
                </div>
              )}
              <div style={{ minHeight: 56, textAlign: 'center' }}>
                {result && (
                  <>
                    <div style={{ fontSize: 18, fontWeight: 700, color: result.ok ? 'var(--teal)' : 'var(--warn)' }}>
                      {result.ok ? 'Đúng: ' : result.toneOnly ? 'Đúng âm, sai thanh: ' : 'Chưa đúng: '}{ch.pinyin} · {ch.hanviet} · {mainMeaning(ch)}
                    </div>
                    {ch.scene && <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>{sceneLine(ownScene(ch.scene, mine))}</div>}
                  </>
                )}
              </div>
              {result && auto && (
                <div className="col" style={{ alignItems: 'center', gap: 10, width: '100%' }}>
                  <div className="row" style={{ gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                    <span className="muted">Xiu chấm</span>
                    <b style={{ fontSize: 18 }}>{GRADES[auto.grade - 1].label}</b>
                    <span className="muted">· {auto.why} · ôn lại sau {intervals[auto.grade]}</span>
                  </div>
                  <button className="btn btn-primary btn-lg" onClick={() => grade(auto.grade)} autoFocus>Tiếp ↵</button>
                  <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
                    <span className="muted" style={{ fontSize: 13 }}>Thấy chưa đúng? Chấm lại:</span>
                    {GRADES.filter((g) => g.rating !== auto.grade).map((g) => (
                      <button key={g.key} onClick={() => grade(g.rating)} className="btn btn-soft" style={{ height: 34, fontSize: 13 }}>
                        {g.label} <span className="muted" style={{ fontWeight: 500 }}>{intervals[g.rating]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
            <aside className="col desk-only" style={{ gap: 14 }}>
              <div className="box" style={{ padding: 16 }}>
                <div style={{ fontWeight: 700, marginBottom: 8 }}>Phím tắt</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 12px', fontSize: 13, color: 'var(--ink-2)' }}>
                  <kbd>↵</kbd><span>Kiểm tra, rồi nhận điểm Xiu chấm</span>
                  <kbd>1 đến 4</kbd><span>Chấm lại: Quên, Khó, Được, Dễ</span>
                  <kbd>Alt H</kbd><span>Gợi ý câu nhớ</span>
                </div>
                <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>Pinyin gõ số thanh (ti2) hoặc có dấu (tí). Hán Việt và nghĩa không cần dấu.</div>
              </div>
              <div className="box col" style={{ padding: 16, gap: 8 }}>
                <div style={{ fontWeight: 700 }}>Phiên này</div>
                <div className="row" style={{ justifyContent: 'space-between' }}><span className="muted">Đúng</span><b>{stats.right} / {stats.done}</b></div>
                <div className="row" style={{ justifyContent: 'space-between' }}><span className="muted">Sai thanh điệu</span><b>{stats.toneMix}</b></div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </Shell>
  );
}
