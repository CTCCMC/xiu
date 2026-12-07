'use client';
import { useEffect, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { PageHeader } from '@/components/PageHeader';
import { Shell } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { myWrapped, storiesFor, type Wrapped, wrappedRange } from '@/lib/more';

export default function WrappedPage() {
  const { session, profile } = useAuth();
  const uid = session?.user.id;
  const [kind, setKind] = useState<'month' | 'year'>('month');
  const [w, setW] = useState<Wrapped | null>(null);
  const [i, setI] = useState(0);
  const card = useRef<HTMLDivElement>(null);
  const range = wrappedRange(kind);

  useEffect(() => { if (uid) { setW(null); setI(0); myWrapped(range.from, range.to).then(setW).catch(() => setW(null)); } }, [uid, kind]); // eslint-disable-line react-hooks/exhaustive-deps

  const stories = w ? storiesFor(w, range.label, profile?.display_name ?? 'Bạn') : [];
  const s = stories[i];

  async function save(share: boolean) {
    if (!card.current) return;
    const url = await toPng(card.current, { pixelRatio: 3 });
    const blob = await (await fetch(url)).blob();
    const file = new File([blob], `xiu-wrapped-${i + 1}.png`, { type: 'image/png' });
    if (share && navigator.canShare?.({ files: [file] })) { navigator.share({ files: [file], text: 'Xiu Wrapped của mình' }).catch(() => {}); return; }
    const a = document.createElement('a'); a.href = url; a.download = file.name; a.click();
  }

  return (
    <Shell>
      <div className="page page-narrow">
        <PageHeader title="Xiu Wrapped" sub={`${range.label}: hành trình chữ Hán của bạn. Chạm bên phải thẻ để xem tiếp.`} actions={
          <div className="seg" role="tablist">
            <button role="tab" aria-selected={kind === 'month'} onClick={() => setKind('month')}>Tháng này</button>
            <button role="tab" aria-selected={kind === 'year'} onClick={() => setKind('year')}>Năm nay</button>
          </div>
        } />
        <div className="col" style={{ alignItems: 'center', gap: 14 }}>
        {!s ? <p className="muted">Đang tổng kết...</p> : (
          <>
            <div className="row" style={{ gap: 4, width: 360 }}>
              {stories.map((_, k) => <div key={k} style={{ flex: 1, height: 4, borderRadius: 2, background: k <= i ? 'var(--ink)' : 'rgba(0,0,0,.15)' }} />)}
            </div>
            <div ref={card} key={i + kind} className="rise" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setI(e.clientX - r.left < r.width / 3 ? Math.max(0, i - 1) : Math.min(stories.length - 1, i + 1)); }}
              style={{ width: 360, height: 640, borderRadius: 24, background: s.bg, color: s.fg, padding: 32, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', cursor: 'pointer', userSelect: 'none', boxShadow: '0 20px 50px rgba(0,0,0,.2)' }}>
              <span style={{ fontSize: 14, letterSpacing: 1, textTransform: 'uppercase', opacity: 0.8 }}>{s.kicker}</span>
              <div className="col" style={{ gap: 12 }}>
                <div className={s.han ? 'han' : ''} style={{ fontSize: s.big.length > 6 ? 64 : 112, fontWeight: 800, lineHeight: 1 }}>{s.big}</div>
                <div style={{ fontSize: 22, lineHeight: 1.35 }}>{s.line}</div>
              </div>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 800 }}>Xiu 秀</span>
                <span style={{ opacity: 0.7, fontSize: 13 }}>{i + 1}/{stories.length}</span>
              </div>
            </div>
            <div className="actions" style={{ width: 360, justifyContent: 'space-between' }}>
              <button className="btn btn-icon btn-sm" aria-label="Thẻ trước" disabled={i === 0} onClick={() => setI(i - 1)}>←</button>
              <div className="actions">
                <button className="btn btn-primary" onClick={() => save(true)}>Chia sẻ thẻ này</button>
                <button className="btn btn-soft" onClick={() => save(false)}>Tải ảnh</button>
              </div>
              <button className="btn btn-icon btn-sm" aria-label="Thẻ sau" disabled={i === stories.length - 1} onClick={() => setI(i + 1)}>→</button>
            </div>
          </>
        )}
        </div>
      </div>
    </Shell>
  );
}
