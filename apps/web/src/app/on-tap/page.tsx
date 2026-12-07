'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CardRow, Character, Grade } from '@xiu/core';
import { GRADES, gradeFromAnswer, meaningMatches, pinyinMatches, previewIntervals } from '@xiu/core';
import { Shell } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { charMap, dueCards, gradeItem, myMnemonic } from '@/lib/data';
import { speak } from '@/lib/speech';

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
  const [stats, setStats] = useState({ right: 0, done: 0, toneMix: 0 });
  const [anim, setAnim] = useState(0);
  const started = useRef(Date.now());
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      setChars(await charMap());
      setQueue((await dueCards(uid, 100)).filter((c) => c.item_type === 'char'));
    })();
  }, [uid]);

  const card = queue?.[idx];
  const ch = card ? chars.get(card.item_id) : undefined;
  const intervals = card ? previewIntervals(card) : {};

  const check = useCallback(() => {
    if (!ch || result) return;
    let r = { ok: false, toneOnly: false };
    if (mode === 'py') r = pinyinMatches(val, ch.pinyin);
    else if (mode === 'hv') r = { ok: meaningMatches(val, ch.hanviet ?? ''), toneOnly: false };
    else r = { ok: meaningMatches(val, ch.meaning ?? ''), toneOnly: false };
    setResult(r);
    setAnim((a) => a + 1);
    speak(ch.hanzi);
  }, [ch, mode, val, result]);

  const grade = useCallback(async (g: Grade) => {
    if (!uid || !card || !ch) return;
    const ms = Date.now() - started.current;
    await gradeItem(uid, 'char', card.item_id, g, { mode, answer: val, correct: result?.ok, ms });
    setStats((s) => ({ right: s.right + (result?.ok ? 1 : 0), done: s.done + 1, toneMix: s.toneMix + (result?.toneOnly ? 1 : 0) }));
    setVal('');
    setResult(null);
    setHint(null);
    started.current = Date.now();
    setIdx((i) => i + 1);
    setTimeout(() => input.current?.focus(), 0);
  }, [uid, card, ch, mode, val, result]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (result && ['1', '2', '3', '4'].includes(e.key)) { e.preventDefault(); grade(Number(e.key) as Grade); }
      if (e.key === 'Enter' && result) grade(gradeFromAnswer(result.ok, result.toneOnly, Date.now() - started.current));
      if (!result && e.key.toLowerCase() === 'h' && e.altKey && ch && uid) myMnemonic(uid, ch.hanzi).then((p) => setHint(p?.lines?.join(' / ') ?? p?.body ?? 'Chưa có câu nhớ'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [result, grade, ch, uid]);

  const m = MODES.find((x) => x.id === mode)!;
  const total = queue?.length ?? 0;

  return (
    <Shell>
      <div className="col" style={{ gap: 16 }}>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <h1 style={{ margin: 0, fontSize: 20 }}>Ôn tập</h1>
          <div className="grow" style={{ height: 6, borderRadius: 3, background: 'var(--paper-2)', overflow: 'hidden', minWidth: 120 }}>
            <div style={{ width: total ? `${(idx / total) * 100}%` : '0%', height: '100%', background: 'var(--seal)', transition: 'width .3s' }} />
          </div>
          <b>{Math.min(idx + 1, total)} / {total}</b>
          <div className="row" role="tablist" style={{ gap: 4, padding: 3, borderRadius: 10, background: 'var(--paper-2)' }}>
            {MODES.map((x) => (
              <button key={x.id} role="tab" aria-selected={mode === x.id} onClick={() => { setMode(x.id); setVal(''); setResult(null); }}
                style={{ height: 30, padding: '0 12px', border: 0, borderRadius: 8, background: mode === x.id ? 'var(--card)' : 'transparent', fontWeight: 600, cursor: 'pointer' }}>{x.label}</button>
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
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 24 }}>
            <section className="box col" style={{ alignItems: 'center', justifyContent: 'center', padding: 30, gap: 18, position: 'relative' }}>
              {result?.ok && <span key={anim} className="seal stamp" style={{ position: 'absolute', right: 28, top: 24, width: 72, height: 72, fontSize: 30 }}>對</span>}
              <div className="muted" style={{ fontSize: 13, fontWeight: 700, letterSpacing: '.08em' }}>{m.prompt}</div>
              <div className="han" style={{ fontSize: 170, lineHeight: 1 }}>{ch.hanzi}</div>
              {hint && <div className="poem" style={{ fontSize: 18 }}>{hint}</div>}
              <form className="row" onSubmit={(e) => { e.preventDefault(); if (!result) check(); }}>
                <label><span style={{ position: 'absolute', left: -9999 }}>Câu trả lời</span>
                  <input ref={input} autoFocus value={val} onChange={(e) => { setVal(e.target.value); }} placeholder={m.ph} autoComplete="off"
                    key={result ? 'r' + anim : 'q'} className={result && !result.ok ? 'shake' : ''}
                    style={{ width: 'min(340px, 60vw)', height: 60, borderRadius: 14, border: `2px solid ${result ? (result.ok ? 'var(--teal)' : 'var(--gold)') : 'var(--line)'}`, background: result ? (result.ok ? '#eef8f5' : '#fbf4e4') : 'var(--card)', padding: '0 20px', fontSize: 24, fontWeight: 600, textAlign: 'center', outline: 'none' }} />
                </label>
                {!result && <button className="btn btn-dark" style={{ height: 60 }}>Kiểm tra ↵</button>}
              </form>
              <div style={{ minHeight: 56, textAlign: 'center' }}>
                {result && (
                  <>
                    <div style={{ fontSize: 18, fontWeight: 700, color: result.ok ? 'var(--teal)' : 'var(--warn)' }}>
                      {result.ok ? 'Đúng: ' : result.toneOnly ? 'Đúng âm, sai thanh: ' : 'Chưa đúng: '}{ch.pinyin} · {ch.hanviet} · {ch.meaning?.split(' / ')[0]}
                    </div>
                    {ch.scene && <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>{ch.scene.person} ở {ch.scene.spot?.toLowerCase()} {ch.scene.place?.toLowerCase()}</div>}
                  </>
                )}
              </div>
              {result && (
                <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
                  {GRADES.map((g) => (
                    <button key={g.key} onClick={() => grade(g.rating)} className="btn" style={{ width: 120, height: 60, flexDirection: 'column', gap: 2,
                      background: ['#f2c9bd', '#f7e8c8', '#dcefeb', 'var(--paper-2)'][g.rating - 1], color: ['#8a2a1a', '#6b4600', '#0f766e', 'var(--ink)'][g.rating - 1] }}>
                      <span>{g.label}</span><span style={{ fontSize: 11, fontWeight: 500 }}><kbd>{g.key}</kbd> · {intervals[g.rating]}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
            <aside className="col" style={{ gap: 14 }}>
              <div className="box" style={{ padding: 16 }}>
                <div style={{ fontWeight: 700, marginBottom: 8 }}>Phím tắt</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 12px', fontSize: 13, color: 'var(--ink-2)' }}>
                  <kbd>↵</kbd><span>Kiểm tra, rồi chấm theo gợi ý</span>
                  <kbd>1 đến 4</kbd><span>Quên, Khó, Được, Dễ</span>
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
