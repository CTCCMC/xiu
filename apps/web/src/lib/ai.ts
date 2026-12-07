import 'server-only';
import { spawn } from 'node:child_process';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ffmpegPath from 'ffmpeg-static';

/** One Claude call that must answer with JSON. Content blocks may include images by URL. */
export async function claudeJson<T>(system: string, content: unknown[], maxTokens = 2000): Promise<T> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('ANTHROPIC_API_KEY not set');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: process.env.MEDIA_MODEL ?? 'claude-sonnet-5-5', max_tokens: maxTokens, system, messages: [{ role: 'user', content }] }),
  });
  const out = await res.json();
  if (!res.ok) throw new Error(out?.error?.message ?? 'claude failed');
  const raw = String(out?.content?.[0]?.text ?? '');
  const a = Math.min(...['{', '['].map((c) => raw.indexOf(c)).filter((i) => i >= 0));
  const b = Math.max(raw.lastIndexOf('}'), raw.lastIndexOf(']'));
  return JSON.parse(raw.slice(a, b + 1)) as T;
}

/** Extracts mono 16 kHz speech audio (mp3, small enough for speech-to-text) from a video file. */
export async function extractAudio(video: Buffer): Promise<Buffer> {
  const dir = tmpdir(), id = Math.random().toString(36).slice(2);
  const src = join(dir, `${id}.in`), dst = join(dir, `${id}.mp3`);
  await writeFile(src, video);
  try {
    await new Promise<void>((resolve, reject) => {
      const p = spawn(ffmpegPath as unknown as string, ['-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-vn', '-ac', '1', '-ar', '16000', '-b:a', '48k', '-t', '120', dst]);
      p.on('error', reject);
      p.on('close', (c) => (c === 0 ? resolve() : reject(new Error('ffmpeg failed'))));
    });
    return await readFile(dst);
  } finally {
    await rm(src, { force: true }); await rm(dst, { force: true });
  }
}

export interface Segment { start: number; end: number; text: string }

/** Chinese speech to timed text with OpenAI's transcription API (segment timestamps). */
export async function transcribe(audio: Buffer): Promise<Segment[]> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY not set');
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(audio)], { type: 'audio/mpeg' }), 'audio.mp3');
  form.append('model', process.env.STT_MODEL ?? 'whisper-1');
  form.append('language', 'zh');
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'segment');
  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: form });
  const out = await res.json();
  if (!res.ok) throw new Error(out?.error?.message ?? 'transcription failed');
  return ((out.segments ?? []) as Segment[]).map((s) => ({ start: s.start, end: s.end, text: String(s.text).trim() })).filter((s) => s.text);
}

export const hanzi = (t: string) => [...new Set([...t].filter((c) => /\p{Script=Han}/u.test(c)))];
