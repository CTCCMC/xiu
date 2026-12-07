'use client';
import { analyzeTones, expectedTones, pitchTrack, scoreTones, toneCurve, type Tone } from '@xiu/core';
import { charMap } from './data';

/** Decodes any browser-playable audio to mono 16 kHz samples. */
export async function decodeAudio(src: Blob | string): Promise<Float32Array> {
  const buf = typeof src === 'string' ? await (await fetch(src)).arrayBuffer() : await src.arrayBuffer();
  const ctx = new AudioContext();
  const audio = await ctx.decodeAudioData(buf);
  ctx.close();
  const sr = 16000;
  const off = new OfflineAudioContext(1, Math.ceil(audio.duration * sr), sr);
  const node = off.createBufferSource();
  node.buffer = audio; node.connect(off.destination); node.start();
  return (await off.startRendering()).getChannelData(0);
}

export async function curveOf(src: Blob | string): Promise<number[]> {
  return toneCurve(pitchTrack(await decodeAudio(src), 16000));
}

export interface ReadAlong { chars: string[]; expected: Tone[]; detected: Tone[]; perSyllable: boolean[]; score: number }

/** Scores a recording of `text` (Chinese characters) on tones. */
export async function scoreReading(src: Blob | string, text: string): Promise<ReadAlong | null> {
  const m = await charMap();
  const { chars, tones } = expectedTones(text, (h) => m.get(h)?.pinyin_num);
  if (!chars.length) return null;
  const r = analyzeTones(pitchTrack(await decodeAudio(src), 16000), chars.length);
  const s = scoreTones(tones, r.detected);
  return { chars, expected: tones, detected: r.detected, ...s };
}
