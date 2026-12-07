'use client';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { Post } from '@xiu/core';
import { PageHeader } from '@/components/PageHeader';
import { Shell } from '@/components/Shell';
import { postsFor, recentPosts } from '@/lib/data';

function ListInner() {
  const chu = useSearchParams().get('chu');
  const [posts, setPosts] = useState<Post[] | null>(null);
  useEffect(() => { (chu ? postsFor(chu, 50) : recentPosts(50)).then(setPosts); }, [chu]);
  return (
    <Shell>
      <div className="page">
        <PageHeader title={chu ? `Câu nhớ cho ${chu}` : 'Câu nhớ mới'} actions={<Link className="btn btn-primary" href={`/cau-nho/viet${chu ? `?chu=${encodeURIComponent(chu)}` : ''}`}>Viết</Link>} />
        {posts === null ? <p className="muted">Đang tải...</p> : posts.length === 0 ? <p className="muted">Chưa có câu nào. Bạn viết câu đầu tiên nhé.</p> : posts.map((p) => (
          <Link key={p.id} href={`/cau-nho/${p.id}`} className="box row" style={{ padding: 16, textDecoration: 'none', alignItems: 'center' }}>
            {p.kind === 'photo' && p.media?.[0]?.url
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={p.media[0].url} alt="" style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover', flex: 'none' }} />
              : p.hanzi ? <span className="han" style={{ fontSize: 44, flex: 'none' }}>{p.hanzi}</span>
              : <span className="seal" style={{ width: 52, height: 52, fontSize: 22 }} aria-hidden>{({ video: '影', voice: '声', link: '链', lesson: '课', photo: '图' } as Record<string, string>)[p.kind] ?? '文'}</span>}
            <div className="grow" style={{ minWidth: 0 }}>
              {p.lines?.length ? <div className="poem" style={{ fontSize: 19 }}>{p.lines[0]} / {p.lines[1]}</div>
                : <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.body || p.media?.[0]?.caption || p.url || ({ video: 'Video', voice: 'Giọng đọc', photo: 'Ảnh', lesson: 'Bài mini', link: 'Link' } as Record<string, string>)[p.kind] || 'Bài đăng'}</div>}
              <div className="muted" style={{ fontSize: 12 }}>@{p.author?.handle} · {p.like_count} thích · {p.comment_count} bình luận{p.is_lucbat ? ' · Chuẩn lục bát' : ''}</div>
            </div>
          </Link>
        ))}
      </div>
    </Shell>
  );
}

export default function PostListPage() {
  return <Suspense fallback={null}><ListInner /></Suspense>;
}
