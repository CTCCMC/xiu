'use client';
import Link from 'next/link';
import type { Post } from '@xiu/core';

/** Renders the media of a post: photo, video (muted autoplay loop in the feed), or a voice clip. */
export function PostMedia({ post, inFeed = false }: { post: Post; inFeed?: boolean }) {
  const m = post.media?.[0];
  return (
    <>
      {m && post.kind === 'photo' && /* eslint-disable-next-line @next/next/no-img-element */ <img src={m.url} alt={m.caption ?? ''} style={{ maxWidth: '100%', maxHeight: inFeed ? 360 : undefined, borderRadius: 12, objectFit: 'cover' }} />}
      {m && post.kind === 'video' && (
        <video src={m.url} controls={!inFeed} autoPlay={inFeed} muted={inFeed} loop={inFeed} playsInline
          onClick={(e) => { const v = e.currentTarget; v.muted = !v.muted; }}
          style={{ width: '100%', maxHeight: inFeed ? 460 : 560, borderRadius: 12, background: '#000', objectFit: 'contain' }} />
      )}
      {m && post.kind === 'voice' && <audio src={m.url} controls style={{ width: '100%' }} />}
      {m?.caption && post.kind !== 'poem' && post.kind !== 'text' && <p style={{ margin: '6px 0 0', fontSize: 16, lineHeight: 1.5 }}>{m.caption}</p>}
      {post.promo && (
        <Link href={`/lop/${post.promo.slug}`} onClick={(e) => e.stopPropagation()} className="btn"
          style={{ background: 'var(--gold)', color: 'var(--ink)', alignSelf: 'flex-start', marginTop: 8 }}>
          Xem lớp: {post.promo.title}
        </Link>
      )}
    </>
  );
}
