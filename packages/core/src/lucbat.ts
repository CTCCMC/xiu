// Lục bát checker for câu nhớ couplets: 6 words, then 8 words, word 6 of each line rhymes.
import { stripVietnamese } from './pinyin';

const ONSET = /^(ngh|ng|gh|nh|ch|tr|th|ph|kh|gi|qu|[bcdghklmnprstvx])/;

export function words(line: string): string[] {
  return line.trim().split(/\s+/).filter(Boolean).map((w) => w.replace(/[.,!?:;"'()]/g, '')).filter(Boolean);
}

export function rhymePart(word: string): string {
  return stripVietnamese(word).replace(/[^a-z]/g, '').replace(ONSET, '');
}

export function rhymes(a: string, b: string): boolean {
  const ra = rhymePart(a);
  return ra !== '' && ra === rhymePart(b);
}

export interface LucBatCheck {
  key: 'six' | 'eight' | 'rhyme' | 'sound' | 'meaning';
  ok: boolean;
  label: string;
}

/**
 * Checks a couplet. Sound cues are the scene words (person, spot, place) the learner should mention;
 * meaning cues are words that carry the character's meaning. Both are optional tips, not requirements.
 */
export function checkLucBat(line1: string, line2: string, soundCues: string[] = [], meaningCues: string[] = []): LucBatCheck[] {
  const w1 = words(line1);
  const w2 = words(line2);
  const all = stripVietnamese(line1 + ' ' + line2);
  const has = (cue: string) => all.includes(stripVietnamese(cue));
  const out: LucBatCheck[] = [
    { key: 'six', ok: w1.length === 6, label: `Câu đầu có 6 chữ (${w1.length})` },
    { key: 'eight', ok: w2.length === 8, label: `Câu sau có 8 chữ (${w2.length})` },
    { key: 'rhyme', ok: w1.length >= 6 && w2.length >= 6 && rhymes(w1[5], w2[5]), label: 'Chữ thứ 6 hai câu vần với nhau' },
  ];
  if (soundCues.length) out.push({ key: 'sound', ok: soundCues.every(has), label: `Có ${soundCues.join(', ')} (âm)` });
  if (meaningCues.length) out.push({ key: 'meaning', ok: meaningCues.some(has), label: `Có nghĩa "${meaningCues[0]}"` });
  return out;
}

export function isLucBat(line1: string, line2: string): boolean {
  return checkLucBat(line1, line2).every((c) => c.ok);
}
