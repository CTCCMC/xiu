import { NextResponse } from 'next/server';
import { spawn } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';
import { analyzeTones, pitchTrack, toneCurve } from '@xiu/core';

export const runtime = 'nodejs';
export const maxDuration = 30;

const ALLOWED = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/post-media/`;

/** Decodes any audio to 16 kHz mono float samples with ffmpeg. */
function decode(input: Buffer): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath as unknown as string, ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-t', '20', '-ac', '1', '-ar', '16000', '-f', 'f32le', 'pipe:1']);
    const out: Buffer[] = [];
    p.stdout.on('data', (d: Buffer) => out.push(d));
    p.on('error', reject);
    p.on('close', (code) => {
      if (code !== 0) return reject(new Error('decode failed'));
      const b = Buffer.concat(out);
      resolve(new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4)));
    });
    p.stdin.on('error', () => {});
    p.stdin.end(input);
  });
}

/**
 * Tone analysis for the mobile app (the web app runs this in the browser).
 * Body: multipart with `audio` (a recording, max 5 MB) and optional `n` (syllable count), or JSON { url } for a stored clip.
 * Returns the pitch curve and detected tones; the app compares them with the expected tones.
 */
export async function POST(req: Request) {
  if (!req.headers.get('authorization')) return NextResponse.json({ error: 'login required' }, { status: 401 });
  let buf: Buffer; let n: number | undefined;
  if (req.headers.get('content-type')?.includes('multipart')) {
    const form = await req.formData();
    const f = form.get('audio');
    if (!(f instanceof Blob) || f.size > 5 * 1024 * 1024) return NextResponse.json({ error: 'audio required, max 5 MB' }, { status: 400 });
    buf = Buffer.from(await f.arrayBuffer());
    n = Number(form.get('n')) || undefined;
  } else {
    const body = await req.json();
    if (typeof body.url !== 'string' || !body.url.startsWith(ALLOWED)) return NextResponse.json({ error: 'bad url' }, { status: 400 });
    buf = Buffer.from(await (await fetch(body.url)).arrayBuffer());
    n = Number(body.n) || undefined;
  }
  try {
    const x = await decode(buf);
    const t = pitchTrack(x, 16000);
    const r = analyzeTones(t, n);
    return NextResponse.json({ curve: toneCurve(t), detected: r.detected });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'failed' }, { status: 422 });
  }
}
