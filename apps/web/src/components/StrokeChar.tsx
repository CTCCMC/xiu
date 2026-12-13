'use client';
import { useEffect, useState } from 'react';

interface Strokes { strokes: string[]; medians: number[][][] }

const cache = new Map<string, Strokes | null>();

/** Draws a character stroke by stroke (makemeahanzi data, LGPL/Arphic). Falls back to the font glyph. */
export function StrokeChar({ hanzi, size = 300, speed = 0.42, replayKey = 0 }: { hanzi: string; size?: number; speed?: number; replayKey?: number }) {
  const [data, setData] = useState<Strokes | null | undefined>(cache.get(hanzi));

  useEffect(() => {
    if (cache.has(hanzi)) { setData(cache.get(hanzi)); return; }
    let alive = true;
    fetch(`/strokes/${hanzi.codePointAt(0)!.toString(16)}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { cache.set(hanzi, d); if (alive) setData(d); })
      .catch(() => { cache.set(hanzi, null); if (alive) setData(null); });
    return () => { alive = false; };
  }, [hanzi]);

  if (!data) {
    return <span className="han" style={{ fontSize: `min(${size * 0.82}px, 60vw)`, lineHeight: 1 }} aria-label={hanzi}>{hanzi}</span>;
  }
  const id = hanzi.codePointAt(0)!.toString(16) + '-' + replayKey;
  return (
    <svg key={id} viewBox="0 0 1024 1024" width={size} height={size} role="img" aria-label={`${hanzi} viết theo thứ tự nét`} style={{ maxWidth: '100%', height: 'auto' }}>
      <defs>
        {data.strokes.map((s, i) => (
          <clipPath id={`c${id}-${i}`} key={i}><path d={s} /></clipPath>
        ))}
      </defs>
      <g transform="scale(1,-1) translate(0,-900)">
        {data.strokes.map((s, i) => (
          <g key={i}>
            <path d={s} fill="#E6DDCC" />
            <polyline
              className="stroke-draw"
              points={data.medians[i].map((p) => p.join(',')).join(' ')}
              clipPath={`url(#c${id}-${i})`}
              pathLength={1}
              fill="none"
              stroke="#1F1A16"
              strokeWidth={128}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="1 1"
              strokeDashoffset={1}
              style={{ animation: `draw ${speed}s cubic-bezier(.5,0,.3,1) ${i * speed}s forwards` }}
            />
          </g>
        ))}
      </g>
    </svg>
  );
}
