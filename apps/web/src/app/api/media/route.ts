import { NextResponse } from 'next/server';
import { claudeJson, extractAudio, hanzi, transcribe } from '@/lib/ai';
import { rpc, SERVER_SECRET } from '@/lib/server';

export const runtime = 'nodejs';
export const maxDuration = 120;

interface Media { url: string; caption?: string; curve?: number[]; subs?: Sub[]; ocr?: Box[] }
interface Sub { s: number; e: number; zh: string; py: string; vi: string }
interface Box { zh: string; py: string; vi: string; x: number; y: number; w: number; h: number }
interface PostRow { id: string; author_id: string; kind: string; media: Media[] }

const SUB_SYSTEM = `Bạn là trợ giảng tiếng Trung cho người Việt. Với mỗi câu tiếng Trung (giản thể) trong mảng đầu vào, trả về pinyin có dấu thanh và bản dịch tiếng Việt tự nhiên, ngắn gọn.
Sửa lỗi nhận dạng giọng nói rõ ràng nếu có, nhưng giữ nguyên ý. Nếu đầu vào là phồn thể, chuyển sang giản thể.
Chỉ trả về JSON: [{"zh": "...", "py": "...", "vi": "..."}] cùng số phần tử và cùng thứ tự với đầu vào.`;

const OCR_SYSTEM = `Bạn đọc chữ Hán trong ảnh (biển hiệu, thực đơn, câu đối, ghi chú) cho người Việt học tiếng Trung.
Tìm từng cụm chữ Hán nhìn thấy được (tối đa 12 cụm, ưu tiên cụm lớn và rõ). Với mỗi cụm trả về:
zh: chữ đúng như trong ảnh, py: pinyin có dấu, vi: nghĩa tiếng Việt ngắn,
x, y, w, h: khung bao quanh cụm chữ, là tỉ lệ 0 đến 1 so với chiều rộng và chiều cao ảnh (x, y là góc trên bên trái).
Không bịa chữ không có trong ảnh. Nếu không có chữ Hán, trả về [].
Chỉ trả về JSON: [{"zh": "...", "py": "...", "vi": "...", "x": 0.1, "y": 0.2, "w": 0.3, "h": 0.1}]`;

async function userId(token: string): Promise<string | null> {
  const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/user`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_KEY!, Authorization: `Bearer ${token}` } });
  return r.ok ? (await r.json()).id ?? null : null;
}

async function knownChars(chars: string[]): Promise<string[]> {
  if (!chars.length) return [];
  const q = encodeURIComponent(`(${chars.join(',')})`);
  const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/characters?select=hanzi&hanzi=in.${q}`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_KEY! } });
  const rows = (await r.json().catch(() => [])) as { hanzi: string }[];
  return chars.filter((c) => rows.some((x) => x.hanzi === c));
}

/**
 * AI enrichment after a post is created, called by the author's app:
 * video: speech-to-text subtitles with pinyin and Vietnamese; photo: Chinese text boxes you can tap.
 * Characters found (that exist in Xiu) are added to the post's tags so the "Ôn" button picks them up.
 */
export async function POST(req: Request) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '');
  const uid = token ? await userId(token) : null;
  if (!uid) return NextResponse.json({ error: 'login required' }, { status: 401 });
  const { postId } = await req.json();
  const post = await rpc<PostRow>('post_for_moderation', { p_secret: SERVER_SECRET, p_post: postId });
  if (!post?.id || post.author_id !== uid) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const media = [...(post.media ?? [])];
  let found: string[] = [];
  try {
    if (post.kind === 'video' && media[0] && !media[0].subs) {
      const buf = Buffer.from(await (await fetch(media[0].url)).arrayBuffer());
      const segs = (await transcribe(await extractAudio(buf))).slice(0, 80);
      if (segs.length) {
        const tr = await claudeJson<{ zh: string; py: string; vi: string }[]>(SUB_SYSTEM, [{ type: 'text', text: JSON.stringify(segs.map((s) => s.text)) }], 4000);
        media[0] = { ...media[0], subs: segs.map((s, i) => ({ s: Math.round(s.start * 100) / 100, e: Math.round(s.end * 100) / 100, zh: tr[i]?.zh ?? s.text, py: tr[i]?.py ?? '', vi: tr[i]?.vi ?? '' })) };
        found = hanzi(media[0].subs!.map((x) => x.zh).join(''));
      } else media[0] = { ...media[0], subs: [] };
    } else if (post.kind === 'photo') {
      for (let i = 0; i < Math.min(media.length, 10); i++) {
        if (media[i].ocr) continue;
        const boxes = await claudeJson<Box[]>(OCR_SYSTEM, [{ type: 'image', source: { type: 'url', url: media[i].url } }, { type: 'text', text: 'Đọc chữ Hán trong ảnh này.' }]);
        const clean = (Array.isArray(boxes) ? boxes : []).filter((b) => b && typeof b.zh === 'string' && hanzi(b.zh).length).slice(0, 12)
          .map((b) => ({ zh: b.zh, py: String(b.py ?? ''), vi: String(b.vi ?? ''), x: clamp(b.x), y: clamp(b.y), w: clamp(b.w, 0.02), h: clamp(b.h, 0.02) }));
        media[i] = { ...media[i], ocr: clean };
        found.push(...hanzi(clean.map((b) => b.zh).join('')));
      }
    } else {
      return NextResponse.json({ ok: true, skipped: true });
    }
    const tags = (await knownChars([...new Set(found)])).slice(0, 20);
    await rpc('set_media_ai', { p_secret: SERVER_SECRET, p_post: post.id, p_media: media, p_tags: tags });
    return NextResponse.json({ ok: true, tags });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : 'failed' }, { status: 502 });
  }
}

function clamp(v: unknown, min = 0) { const n = Number(v); return Number.isFinite(n) ? Math.max(min, Math.min(1, n)) : min; }
