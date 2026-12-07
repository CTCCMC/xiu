'use client';
import Link from 'next/link';
import type { Post } from '@xiu/core';
import { MiniLesson, ReadAlongButton, TagBar, ToneCurve } from './Extras';
import { OcrPhoto, SubtitledVideo } from './AiMedia';

/** Renders a post's media: photos (swipeable, up to 10), video, voice with its tone curve, Bài mini, tags and class promotion. */
export function PostMedia({ post, inFeed = false }: { post: Post; inFeed?: boolean }) {
  const m = post.media?.[0];
  const caption = m?.caption;
  return (
    <>
      {post.kind === 'photo' && !!post.media?.length && (
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', scrollSnapType: 'x mandatory', borderRadius: 12 }}>
          {post.media.map((p) => <OcrPhoto key={p.url} url={p.url} boxes={p.ocr} alt={p.caption} maxHeight={inFeed ? 380 : 620} />)}
        </div>
      )}
      {post.kind === 'photo' && (post.media?.length ?? 0) > 1 && <span className="muted" style={{ fontSize: 12 }}>{post.media.length} ảnh, vuốt ngang để xem</span>}
      {m && post.kind === 'video' && (
        <SubtitledVideo url={m.url} subs={m.subs} inFeed={inFeed} />
      )}
      {m && post.kind === 'voice' && (
        <div className="col" style={{ gap: 6 }} onClick={(e) => e.stopPropagation()}>
          {m.curve && <ToneCurve curve={m.curve} />}
          <audio src={m.url} controls style={{ width: '100%' }} />
        </div>
      )}
      {caption && post.kind !== 'poem' && post.kind !== 'text' && <p style={{ margin: '6px 0 0', fontSize: 16, lineHeight: 1.5 }}>{caption}</p>}
      {post.kind === 'voice' && caption && <ReadAlongButton text={caption} />}
      {post.kind === 'lesson' && post.cards && <MiniLesson cards={post.cards} />}
      {post.place && <span className="muted" style={{ fontSize: 13 }}>📍 {post.place}{post.city ? `, ${post.city}` : ''} · <Link href="/ban-do" onClick={(e) => e.stopPropagation()}>Bản đồ chữ</Link></span>}
      <TagBar post={post} />
      {post.promo && (
        <Link href={`/lop/${post.promo.slug}`} onClick={(e) => e.stopPropagation()} className="btn"
          style={{ background: 'var(--gold)', color: 'var(--ink)', alignSelf: 'flex-start', marginTop: 8 }}>
          Xem lớp: {post.promo.title}
        </Link>
      )}
    </>
  );
}
