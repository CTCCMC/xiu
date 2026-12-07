'use client';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { Post } from '@xiu/core';
import { Shell } from '@/components/Shell';
import { postsFor, recentPosts } from '@/lib/data';

function ListInner() {
  const chu = useSearchParams().get('chu');
  const [posts, setPosts] = useState<Post[] | null>(null);
  useEffect(() => { (chu ? postsFor(chu, 50) : recentPosts(50)).then(setPosts); }, [chu]);
  return (
    <Shell>
      <div className="col" style={{ maxWidth: 720 }}>
        <div className="row"><h1 style={{ margin: 0, fontSize: 22 }} className="grow">{chu ? `Câu nhớ cho ${chu}` : 'Câu nhớ mới'}</h1><Link className="btn btn-primary" href={`/cau-nho/viet${chu ? `?chu=${encodeURIComponent(chu)}` : ''}`}>Viết</Link></div>
        {posts === null ? <p className="muted">Đang tải...</p> : posts.length === 0 ? <p className="muted">Chưa có câu nào. Bạn viết câu đầu tiên nhé.</p> : posts.map((p) => (
          <Link key={p.id} href={`/cau-nho/${p.id}`} className="box row" style={{ padding: 16, textDecoration: 'none' }}>
            {p.hanzi && <span className="han" style={{ fontSize: 44 }}>{p.hanzi}</span>}
            <div className="grow">
              {p.lines?.length ? <div className="poem" style={{ fontSize: 19 }}>{p.lines[0]} / {p.lines[1]}</div> : <div>{p.body ?? p.url}</div>}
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
