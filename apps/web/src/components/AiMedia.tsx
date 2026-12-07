'use client';
import Link from 'next/link';
import { useState } from 'react';
import { type OcrBox, type Sub, hanziIn, subAt } from '@/lib/more';
import { speak } from '@/lib/speech';

type SubMode = 'all' | 'zh' | 'off';

/** Video with timed subtitles: Chinese, pinyin and Vietnamese. Tap a line to see its characters. */
export function SubtitledVideo({ url, subs, inFeed }: { url: string; subs?: Sub[]; inFeed?: boolean }) {
  const [t, setT] = useState(0);
  const [mode, setMode] = useState<SubMode>('all');
  const [open, setOpen] = useState<Sub | null>(null);
  const cur = mode === 'off' ? null : subAt(subs, t);
  return (
    <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: '#000' }} onClick={(e) => e.stopPropagation()}>
      <video src={url} controls={!inFeed} autoPlay={inFeed} muted={inFeed} loop={inFeed} playsInline
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
        onClick={(e) => { if (inFeed) { const v = e.currentTarget; v.muted = !v.muted; } }}
        style={{ width: '100%', maxHeight: inFeed ? 460 : 560, display: 'block', objectFit: 'contain' }} />
      {cur && (
        <button onClick={() => setOpen(open === cur ? null : cur)} style={{ position: 'absolute', left: 12, right: 12, bottom: inFeed ? 14 : 56, background: 'rgba(20,16,13,.72)', color: '#fff', border: 0, borderRadius: 12, padding: '8px 12px', textAlign: 'center', cursor: 'pointer' }}>
          <div className="han" style={{ fontSize: 22, lineHeight: 1.3 }}>{cur.zh}</div>
          {mode === 'all' && <div style={{ fontSize: 14, opacity: 0.9 }}>{cur.py}</div>}
          {mode === 'all' && <div style={{ fontSize: 14, color: '#E7B651' }}>{cur.vi}</div>}
        </button>
      )}
      {!!subs?.length && (
        <div style={{ position: 'absolute', top: 10, right: 10, display: 'flex', gap: 4 }}>
          {(['all', 'zh', 'off'] as SubMode[]).map((m) => (
            <button key={m} onClick={() => setMode(m)} className="chip" style={{ background: mode === m ? '#F6F1E7' : 'rgba(20,16,13,.6)', color: mode === m ? '#1F1A16' : '#F6F1E7' }}>
              {m === 'all' ? 'Phụ đề đủ' : m === 'zh' ? 'Chỉ chữ Hán' : 'Tắt'}
            </button>
          ))}
        </div>
      )}
      {open && <LinePanel zh={open.zh} py={open.py} vi={open.vi} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** Photo with tappable boxes around the Chinese text the AI found. */
export function OcrPhoto({ url, boxes, maxHeight, alt }: { url: string; boxes?: OcrBox[]; maxHeight: number; alt?: string }) {
  const [sel, setSel] = useState<OcrBox | null>(null);
  const [show, setShow] = useState(true);
  return (
    <div style={{ flex: '0 0 100%', scrollSnapAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }} onClick={(e) => e.stopPropagation()}>
      <div style={{ position: 'relative', display: 'inline-block', maxWidth: '100%' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={alt ?? ''} loading="lazy" style={{ display: 'block', maxWidth: '100%', maxHeight, width: 'auto', height: 'auto', borderRadius: 12 }} />
        {show && boxes?.map((b, i) => (
          <button key={i} aria-label={`${b.zh}: ${b.vi}`} onClick={() => setSel(sel === b ? null : b)}
            style={{ position: 'absolute', left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%`, border: `2px solid ${sel === b ? '#E7B651' : 'rgba(184,50,31,.9)'}`, background: sel === b ? 'rgba(231,182,81,.25)' : 'rgba(184,50,31,.12)', borderRadius: 6, cursor: 'pointer', padding: 0 }} />
        ))}
      </div>
      {!!boxes?.length && (
        <button className="chip" onClick={() => { setShow(!show); setSel(null); }}>
          {show ? `Đã tìm ${boxes.length} cụm chữ · bấm vào khung để tra` : 'Hiện khung chữ'}
        </button>
      )}
      {sel && <LinePanel zh={sel.zh} py={sel.py} vi={sel.vi} onClose={() => setSel(null)} light />}
    </div>
  );
}

function LinePanel({ zh, py, vi, onClose, light }: { zh: string; py: string; vi: string; onClose: () => void; light?: boolean }) {
  return (
    <div className="rise" style={{ position: light ? 'relative' : 'absolute', left: light ? undefined : 12, right: light ? undefined : 12, top: light ? undefined : 12, width: light ? '100%' : undefined, background: 'var(--card)', color: 'var(--ink)', borderRadius: 14, padding: 12, display: 'flex', flexDirection: 'column', gap: 6, boxShadow: '0 10px 30px rgba(0,0,0,.2)' }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <b className="han" style={{ fontSize: 26 }}>{zh}</b>
        <div className="row" style={{ gap: 6 }}>
          <button className="btn btn-icon btn-sm" aria-label="Nghe" onClick={() => speak(zh)}>🔊</button>
          <button className="btn btn-icon btn-sm" aria-label="Đóng" onClick={onClose}>✕</button>
        </div>
      </div>
      <span>{py}</span>
      <span className="muted">{vi}</span>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {hanziIn(zh).map((h) => <Link key={h} href={`/hoc/${encodeURIComponent(h)}`} className="chip han" style={{ fontSize: 18 }}>{h}</Link>)}
      </div>
      <span className="muted" style={{ fontSize: 11 }}>Do AI nhận dạng, có thể sai.</span>
    </div>
  );
}
