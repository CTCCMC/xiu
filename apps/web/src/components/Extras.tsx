'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { MiniCard, Post } from '@xiu/core';
import { useAuth } from '@/lib/auth';
import { gradeItem } from '@/lib/data';
import { addTagsToReviews, hanziIn, toggleToneVote } from '@/lib/more';
import { scoreReading, type ReadAlong } from '@/lib/tone';

const TONE_MARK = ['', 'ˉ', 'ˊ', 'ˇ', 'ˋ', '·'];

/** Pitch curve of a voice clip (values 0..1, -1 = silence). */
export function ToneCurve({ curve, height = 56 }: { curve: number[]; height?: number }) {
  if (!curve?.length) return null;
  const w = 300, segs: string[] = [];
  let d = '';
  curve.forEach((v, i) => {
    const x = (i / (curve.length - 1)) * w, y = height - 6 - v * (height - 12);
    if (v < 0) { if (d) segs.push(d); d = ''; return; }
    d += (d ? ' L ' : 'M ') + x.toFixed(1) + ' ' + y.toFixed(1);
  });
  if (d) segs.push(d);
  return (
    <svg viewBox={`0 0 ${w} ${height}`} style={{ width: '100%', height }} aria-label="Đường thanh điệu">
      {[0.25, 0.5, 0.75].map((g) => <line key={g} x1={0} x2={w} y1={height * g} y2={height * g} stroke="currentColor" opacity={0.08} />)}
      {segs.map((p, i) => <path key={i} d={p} fill="none" stroke="var(--seal)" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />)}
    </svg>
  );
}

/** Chips for the characters in a post, plus an "Ôn" button that adds them to your reviews. */
export function TagBar({ post }: { post: Post }) {
  const { session, isPro } = useAuth();
  const [msg, setMsg] = useState('');
  const tags = post.tags?.length ? post.tags : [];
  if (!tags.length) return null;
  return (
    <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }} onClick={(e) => e.stopPropagation()}>
      {tags.map((h) => <Link key={h} href={`/hoc/${encodeURIComponent(h)}`} className="chip han" style={{ fontSize: 18 }}>{h}</Link>)}
      {session && (
        <button className="btn btn-dark btn-sm" onClick={async () => {
          const r = await addTagsToReviews(session.user.id, isPro, tags);
          setMsg(r.added ? `Đã thêm ${r.added} chữ vào ôn tập` + (r.skipped ? `, ${r.skipped} chữ để mai (hết lượt mới hôm nay)` : '') : r.skipped ? 'Hết lượt chữ mới hôm nay' : 'Bạn đã học các chữ này rồi');
        }}>Ôn</button>
      )}
      {msg && <span className="muted" style={{ fontSize: 13 }}>{msg}</span>}
    </div>
  );
}

/** Đọc cùng: record yourself reading the same sentence and get a tone score per character. */
export function ReadAlongButton({ text }: { text: string }) {
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [res, setRes] = useState<ReadAlong | null>(null);
  const [state, setState] = useState<'idle' | 'rec' | 'scoring' | 'none'>('idle');
  if (!hanziIn(text).length) return null;
  async function start() {
    setRes(null);
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const r = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    r.ondataavailable = (e) => chunks.push(e.data);
    r.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      setState('scoring');
      try {
        const out = await scoreReading(new Blob(chunks, { type: r.mimeType }), text);
        setRes(out); setState(out ? 'idle' : 'none');
      } catch { setState('none'); }
    };
    r.start(); setRec(r); setState('rec');
    setTimeout(() => { if (r.state === 'recording') r.stop(); setRec(null); }, 15000);
  }
  return (
    <div className="col" style={{ gap: 8 }} onClick={(e) => e.stopPropagation()}>
      {state === 'rec'
        ? <button className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => { rec?.stop(); setRec(null); }}>■ Dừng và chấm</button>
        : <button className="btn btn-soft btn-sm" style={{ alignSelf: 'flex-start' }} disabled={state === 'scoring'} onClick={start}>{state === 'scoring' ? 'Đang chấm thanh...' : '🎙 Đọc cùng'}</button>}
      {state === 'none' && <span className="muted" style={{ fontSize: 13 }}>Chưa nghe rõ, đọc to và chậm hơn chút nhé.</span>}
      {res && (
        <div className="box col" style={{ padding: 12, gap: 8 }}>
          <b>Thanh điệu đúng {res.score}%</b>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {res.chars.map((c, i) => (
              <div key={i} className="col" style={{ alignItems: 'center', padding: '4px 8px', borderRadius: 10, background: res.perSyllable[i] ? 'rgba(47,125,109,.15)' : 'rgba(184,55,43,.15)' }}>
                <span className="han" style={{ fontSize: 24 }}>{c}</span>
                <span style={{ fontSize: 12 }}>cần {TONE_MARK[res.expected[i]]} · bạn {TONE_MARK[res.detected[i] ?? 5]}</span>
              </div>
            ))}
          </div>
          <span className="muted" style={{ fontSize: 12 }}>Bản thử nghiệm: máy chấm theo đường cao độ, chưa thay được giáo viên.</span>
        </div>
      )}
    </div>
  );
}

export function ToneVoteButton({ post, on, onChange }: { post: Post; on: boolean; onChange: (v: boolean) => void }) {
  const { session } = useAuth();
  if (post.kind !== 'voice' || !session || session.user.id === post.author_id) return null;
  return (
    <button className={'btn btn-sm ' + (on ? 'btn-dark' : 'btn-soft')} style={{ alignSelf: 'flex-start' }} onClick={async (e) => { e.stopPropagation(); onChange(!on); await toggleToneVote(session.user.id, post.id, on); }}>
      Chuẩn thanh {(post.tone_count ?? 0) + (on ? 1 : 0)}
    </button>
  );
}

/** Bài mini: 5 to 10 question cards played inside one feed card. Right answers schedule the character for review. */
export function MiniLesson({ cards }: { cards: MiniCard[] }) {
  const { session } = useAuth();
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  if (i >= cards.length) return (
    <div className="col" style={{ gap: 8, alignItems: 'center', padding: 12 }}>
      <b style={{ fontSize: 22 }}>Xong bài mini!</b>
      <span>Đúng {right}/{cards.length} câu. Các chữ đã vào lịch ôn tập của bạn.</span>
      <button className="btn btn-soft btn-sm" onClick={() => { setI(0); setPick(null); setRight(0); }}>Làm lại</button>
    </div>
  );
  const c = cards[i];
  return (
    <div className="col" style={{ gap: 10 }} onClick={(e) => e.stopPropagation()}>
      <div className="row" style={{ justifyContent: 'space-between' }}><span className="chip">Bài mini</span><span className="muted">{i + 1}/{cards.length}</span></div>
      <div className="han" style={{ fontSize: 64, textAlign: 'center' }}>{c.hanzi}</div>
      <b style={{ textAlign: 'center' }}>{c.question}</b>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {c.options.map((o, k) => (
          <button key={k} className="btn btn-lg" disabled={pick != null} onClick={async () => {
            setPick(k);
            const ok = k === c.answer;
            if (ok) setRight((r) => r + 1);
            if (session) gradeItem(session.user.id, 'char', c.hanzi, ok ? 3 : 1, { mode: 'mini', correct: ok }).catch(() => {});
          }} style={{ background: pick == null ? 'var(--card)' : k === c.answer ? 'var(--teal, #2F7D6D)' : k === pick ? 'var(--seal)' : 'var(--card)', color: pick != null && (k === c.answer || k === pick) ? '#fff' : 'var(--ink)' }}>{o}</button>
        ))}
      </div>
      {pick != null && (
        <>
          {c.explain && <p style={{ margin: 0 }}>{c.explain}</p>}
          <button className="btn btn-primary btn-block" onClick={() => { setI(i + 1); setPick(null); }}>Tiếp</button>
        </>
      )}
    </div>
  );
}
