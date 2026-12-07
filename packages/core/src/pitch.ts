/**
 * Tone analysis for Giọng đọc and Đọc cùng.
 * Pitch tracking (normalized autocorrelation), syllable segmentation by energy, and a rule-based
 * Mandarin tone classifier working in semitones relative to the speaker's own median pitch.
 * This is a learning aid, not a lab-grade scorer: it is tuned for one clear sentence of 1 to 12 syllables.
 */

export interface PitchTrack { f0: (number | null)[]; rms: number[]; hop: number }

const MIN_F0 = 75, MAX_F0 = 500;

export function pitchTrack(x: Float32Array, sr: number, hopSec = 0.01, winSec = 0.04): PitchTrack {
  const hop = Math.max(1, Math.round(sr * hopSec));
  const win = Math.round(sr * winSec);
  const minLag = Math.floor(sr / MAX_F0), maxLag = Math.min(win - 1, Math.ceil(sr / MIN_F0));
  const f0: (number | null)[] = [], rms: number[] = [];
  let peak = 0;
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
  const gate = Math.max(peak * 0.04, 1e-4);
  for (let start = 0; start + win <= x.length; start += hop) {
    let e = 0;
    for (let i = 0; i < win; i++) e += x[start + i] * x[start + i];
    const r = Math.sqrt(e / win);
    rms.push(r);
    if (r < gate * 0.5) { f0.push(null); continue; }
    let best = 0, bestLag = 0;
    const corr: number[] = [];
    for (let lag = minLag; lag <= maxLag; lag++) {
      let num = 0, a = 0, b = 0;
      for (let i = 0; i + lag < win; i++) {
        const u = x[start + i], v = x[start + i + lag];
        num += u * v; a += u * u; b += v * v;
      }
      const c = num / (Math.sqrt(a * b) || 1);
      corr.push(c);
      if (c > best) { best = c; bestLag = lag; }
    }
    if (best < 0.55) { f0.push(null); continue; }
    // prefer the shortest lag that is nearly as good, to avoid octave-down errors
    for (let k = 0; k < corr.length; k++) {
      if (corr[k] > best * 0.9 && (k === 0 || corr[k] >= corr[k - 1]) && (k === corr.length - 1 || corr[k] >= corr[k + 1])) { bestLag = minLag + k; break; }
    }
    f0.push(sr / bestLag);
  }
  return { f0: smooth(f0), rms, hop: hopSec };
}

/** Median filter of 5 frames over voiced values, dropping octave jumps. */
function smooth(f: (number | null)[]): (number | null)[] {
  return f.map((v, i) => {
    if (v == null) return null;
    const w = f.slice(Math.max(0, i - 2), i + 3).filter((x): x is number => x != null).sort((a, b) => a - b);
    const m = w[Math.floor(w.length / 2)];
    return Math.abs(12 * Math.log2(v / m)) > 5 ? m : v;
  });
}

const st = (hz: number, ref: number) => 12 * Math.log2(hz / ref);

export function medianF0(t: PitchTrack): number | null {
  const v = t.f0.filter((x): x is number => x != null).sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : null;
}

/** Voiced runs (frame index ranges). Short gaps are bridged; very short runs dropped. */
export function voicedRuns(t: PitchTrack, minFrames = 6, maxGap = 2): [number, number][] {
  const runs: [number, number][] = [];
  let s = -1, gap = 0;
  for (let i = 0; i <= t.f0.length; i++) {
    const on = i < t.f0.length && t.f0[i] != null;
    if (on) { if (s < 0) s = i; gap = 0; }
    else if (s >= 0) {
      gap++;
      if (gap > maxGap || i === t.f0.length) { const e = i - gap; if (e - s + 1 >= minFrames) runs.push([s, e]); s = -1; gap = 0; }
    }
  }
  return runs;
}

/** Splits voiced speech into n syllables: energy dips inside runs become boundaries, then runs merge or split to n. */
export function segmentSyllables(t: PitchTrack, n?: number): [number, number][] {
  let segs: [number, number][] = [];
  for (const [a, b] of voicedRuns(t)) {
    // split a run at clear energy valleys
    let start = a;
    for (let i = a + 4; i <= b - 4; i++) {
      const r = t.rms[i];
      const left = Math.max(...t.rms.slice(start, i)), right = Math.max(...t.rms.slice(i + 1, Math.min(b + 1, i + 12)));
      if (r < 0.55 * Math.min(left, right) && r <= t.rms[i - 1] && r <= t.rms[i + 1] && i - start >= 6) { segs.push([start, i]); start = i + 1; }
    }
    if (b - start >= 4) segs.push([start, b]);
  }
  if (!n || segs.length === 0) return segs;
  while (segs.length > n) {
    // merge the pair with the smallest gap
    let k = 0, g = Infinity;
    for (let i = 0; i < segs.length - 1; i++) { const d = segs[i + 1][0] - segs[i][1]; if (d < g) { g = d; k = i; } }
    segs.splice(k, 2, [segs[k][0], segs[k + 1][1]]);
  }
  while (segs.length < n) {
    let k = 0;
    for (let i = 1; i < segs.length; i++) if (segs[i][1] - segs[i][0] > segs[k][1] - segs[k][0]) k = i;
    const [a, b] = segs[k];
    if (b - a < 8) break;
    const m = Math.floor((a + b) / 2);
    segs.splice(k, 1, [a, m], [m + 1, b]);
  }
  return segs;
}

export type Tone = 1 | 2 | 3 | 4 | 5;

/** Classifies one syllable from its pitch contour in semitones relative to the speaker median. */
export function classifyContour(c: number[]): Tone {
  const v = c.filter((x) => Number.isFinite(x));
  if (v.length < 3) return 5;
  const k = Math.max(1, Math.floor(v.length / 5));
  const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  const start = avg(v.slice(0, k)), end = avg(v.slice(-k)), mean = avg(v);
  let minI = 0;
  for (let i = 1; i < v.length; i++) if (v[i] < v[minI]) minI = i;
  const min = v[minI], rel = minI / (v.length - 1);
  const rise = end - start;
  if (rise <= -3) return 4;
  if (min < start - 1.5 && min < end - 1.5 && rel > 0.2 && rel < 0.8) return 3;
  if (rise >= 2) return rel < 0.5 && min < start - 1 && mean < -1.5 ? 3 : 2;
  if (mean <= -2.5) return 3;
  if (Math.abs(rise) < 2 && mean > -1.5) return 1;
  return rise < 0 ? 4 : 2;
}

export interface ToneResult { detected: Tone[]; contours: number[][]; segments: [number, number][] }

export function analyzeTones(t: PitchTrack, syllables?: number): ToneResult {
  const ref = medianF0(t);
  if (!ref) return { detected: [], contours: [], segments: [] };
  const segments = segmentSyllables(t, syllables);
  const contours = segments.map(([a, b]) => t.f0.slice(a, b + 1).filter((x): x is number => x != null).map((hz) => st(hz, ref)));
  return { detected: contours.map(classifyContour), contours, segments };
}

/** Scores detected tones against expected ones. Neutral tone (5) always counts as right. */
export function scoreTones(expected: Tone[], detected: Tone[]): { perSyllable: boolean[]; score: number } {
  const perSyllable = expected.map((e, i) => e === 5 || detected[i] === e
    // third tone before third tone is spoken as second (tone sandhi)
    || (e === 3 && expected[i + 1] === 3 && detected[i] === 2));
  const score = expected.length ? Math.round((100 * perSyllable.filter(Boolean).length) / expected.length) : 0;
  return { perSyllable, score };
}

/** A compact curve (0..1 height values) for drawing on a card. */
export function toneCurve(t: PitchTrack, points = 48): number[] {
  const ref = medianF0(t);
  if (!ref) return [];
  const runs = voicedRuns(t);
  if (!runs.length) return [];
  const a = runs[0][0], b = runs[runs.length - 1][1];
  const out: number[] = [];
  for (let i = 0; i < points; i++) {
    const j = Math.round(a + ((b - a) * i) / (points - 1));
    const hz = t.f0[j];
    out.push(hz == null ? NaN : Math.max(0, Math.min(1, (st(hz, ref) + 8) / 16)));
  }
  return out.map((v) => (Number.isNaN(v) ? -1 : Math.round(v * 100) / 100));
}

/** Expected tones for a Chinese sentence: one per Han character, read from numbered pinyin. */
export function expectedTones(text: string, pinyinNum: (hanzi: string) => string | undefined): { chars: string[]; tones: Tone[] } {
  const chars = [...text].filter((ch) => /\p{Script=Han}/u.test(ch));
  const tones = chars.map((ch) => {
    const p = pinyinNum(ch);
    const m = p?.match(/([1-5])$/);
    return (m ? Number(m[1]) : 5) as Tone;
  });
  return { chars, tones };
}
