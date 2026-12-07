import { NextResponse } from 'next/server';
import { rpc, SERVER_SECRET } from '@/lib/server';

interface PostRow { id: string; author_id: string; hanzi: string | null; kind: string; body: string | null; lines: string[] | null; url: string | null; media: { url: string; caption?: string }[]; class_id: string | null; ai_checked_at: string | null }

const LABELS = ['learning', 'social', 'offtopic', 'spam', 'unsafe'] as const;

const SYSTEM = `Bạn kiểm duyệt bài đăng cho Xiu, một app học tiếng Trung cho người Việt.
Phân loại bài vào đúng một nhãn:
- learning: giúp học tiếng Trung (câu nhớ, mẹo, giải thích chữ, đọc, phát âm, bài hát kèm lời giải thích, ảnh biển hiệu chữ Hán, quảng bá lớp học tiếng Trung).
- social: trò chuyện thân thiện liên quan đến việc học (khoe tiến độ, động viên, hỏi bài) nhưng ít nội dung học.
- offtopic: không liên quan đến học tiếng Trung nhưng vô hại.
- spam: quảng cáo ngoài lề, link bán hàng, lừa đảo, kêu gọi chuyển khoản, nội dung lặp.
- unsafe: tục tĩu, xúc phạm, thù ghét, bạo lực, khiêu dâm, thông tin cá nhân người khác, hoặc nội dung chính trị kích động.
Chấm quality từ 0 đến 1 theo mức hữu ích cho người học.
Chỉ trả về JSON: {"label": "...", "quality": 0.0, "reason": "lý do ngắn bằng tiếng Việt"}`;

/**
 * AI check of a new post. Called by the app right after posting. Text, captions and the first image are sent
 * to Claude; videos and voice are judged on their caption and flagged for a human when unclear.
 */
export async function POST(req: Request) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return NextResponse.json({ error: 'login required' }, { status: 401 });
  const { postId } = await req.json();
  const post = await rpc<PostRow>('post_for_moderation', { p_secret: SERVER_SECRET, p_post: postId });
  if (!post?.id) return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (post.ai_checked_at) return NextResponse.json({ ok: true, cached: true });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return NextResponse.json({ ok: true, skipped: 'ANTHROPIC_API_KEY not set' });

  const text = [
    `Loại bài: ${post.kind}${post.class_id ? ' (quảng bá lớp học)' : ''}`,
    post.hanzi ? `Chữ: ${post.hanzi}` : '',
    post.lines?.length ? `Thơ: ${post.lines.join(' / ')}` : '',
    post.body ? `Nội dung: ${post.body}` : '',
    post.url ? `Link: ${post.url}` : '',
    post.media?.map((m) => m.caption).filter(Boolean).join(' · ') ? `Chú thích: ${post.media.map((m) => m.caption).filter(Boolean).join(' · ')}` : '',
  ].filter(Boolean).join('\n');

  const content: unknown[] = [{ type: 'text', text }];
  const img = post.kind === 'photo' ? post.media?.[0]?.url : null;
  if (img) content.unshift({ type: 'image', source: { type: 'url', url: img } });

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: process.env.MODERATION_MODEL ?? 'claude-haiku-5-5', max_tokens: 200, system: SYSTEM, messages: [{ role: 'user', content }] }),
    });
    const out = await res.json();
    const raw = String(out?.content?.[0]?.text ?? '');
    const json = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    const label = LABELS.includes(json.label) ? json.label : 'social';
    const quality = Math.max(0, Math.min(1, Number(json.quality) || 0.5));
    await rpc('set_ai_verdict', { p_secret: SERVER_SECRET, p_post: post.id, p_label: label, p_quality: quality, p_reason: String(json.reason ?? '').slice(0, 300) });
    return NextResponse.json({ ok: true, label, quality });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : 'moderation failed' }, { status: 502 });
  }
}
