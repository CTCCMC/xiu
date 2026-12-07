import { expectedTones, scoreTones, type Tone } from '@xiu/core';
import { charMap } from './data';
import { supabase, WEB_ORIGIN } from './supabase';

async function analyze(uri: string, n?: number): Promise<{ curve: number[]; detected: Tone[] }> {
  const { data } = await supabase().auth.getSession();
  const form = new FormData();
  form.append('audio', { uri, name: 'rec.m4a', type: 'audio/mp4' } as unknown as Blob);
  if (n) form.append('n', String(n));
  const res = await fetch(`${WEB_ORIGIN}/api/tone`, { method: 'POST', headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}` }, body: form });
  if (!res.ok) throw new Error('tone');
  return res.json();
}

/** Pitch curve for a new voice post (drawn on the card). */
export async function curveOf(uri: string): Promise<number[]> {
  return (await analyze(uri)).curve;
}

export interface ReadAlong { chars: string[]; expected: Tone[]; detected: Tone[]; perSyllable: boolean[]; score: number }

export async function scoreReading(uri: string, text: string): Promise<ReadAlong | null> {
  const m = await charMap();
  const { chars, tones } = expectedTones(text, (h) => m.get(h)?.pinyin_num);
  if (!chars.length) return null;
  const r = await analyze(uri, chars.length);
  return { chars, expected: tones, detected: r.detected, ...scoreTones(tones, r.detected) };
}
