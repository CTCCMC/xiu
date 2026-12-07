'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { Post } from '@xiu/core';
import { Shell, Seal } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { comments as loadComments, getPost, myDownvotes, myLikes, report, toggleDownvote, toggleLike, usePost as adoptPost } from '@/lib/data';
import { PostMedia } from '@/components/PostMedia';
import { ToneVoteButton } from '@/components/Extras';
import { myToneVotes } from '@/lib/more';
import { supabase } from '@/lib/supabase';

export default function PostPage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const uid = session?.user.id;
  const [post, setPost] = useState<Post | null | undefined>(undefined);
  const [liked, setLiked] = useState(false);
  const [list, setList] = useState<Awaited<ReturnType<typeof loadComments>>>([]);
  const [body, setBody] = useState('');
  const [following, setFollowing] = useState(false);
  const [used, setUsed] = useState(false);
  const [note, setNote] = useState('');
  const [down, setDown] = useState(false);
  const [toneOn, setToneOn] = useState(false);

  useEffect(() => {
    (async () => {
      const p = await getPost(id);
      setPost(p);
      setList(await loadComments(id));
      if (uid && p) {
        setLiked((await myLikes(uid, [id])).has(id));
        setDown((await myDownvotes(uid, [id])).has(id));
        if (p.kind === 'voice' && (await myToneVotes(uid, [id])).has(id)) { setToneOn(true); setPost({ ...p, tone_count: Math.max(0, (p.tone_count ?? 1) - 1) }); }
        if (p.class_id) {
          const { data: c } = await supabase().from('classes').select('slug, title').eq('id', p.class_id).maybeSingle();
          if (c) setPost({ ...p, promo: c });
        }
        const { data } = await supabase().from('follows').select('followee').eq('follower', uid).eq('followee', p.author_id).maybeSingle();
        setFollowing(!!data);
      }
    })();
  }, [id, uid]);

  if (post === undefined) return <Shell><p className="muted">Đang tải...</p></Shell>;
  if (!post) return <Shell><p>Không tìm thấy bài này.</p></Shell>;

  async function like() {
    if (!uid || !post) return;
    setLiked(!liked);
    setPost({ ...post, like_count: post.like_count + (liked ? -1 : 1) });
    await toggleLike(uid, post.id, liked);
  }
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!uid || !body.trim()) return;
    await supabase().from('comments').insert({ post_id: id, author_id: uid, body: body.trim() });
    setBody('');
    setList(await loadComments(id));
  }
  async function follow() {
    if (!uid || !post) return;
    if (following) await supabase().from('follows').delete().eq('follower', uid).eq('followee', post.author_id);
    else await supabase().from('follows').insert({ follower: uid, followee: post.author_id });
    setFollowing(!following);
  }

  return (
    <Shell>
      <div className="col" style={{ maxWidth: 640, gap: 14 }}>
        <div className="row">
          <Seal ch={post.author?.seal_char ?? '学'} size={40} />
          <div className="grow"><b>@{post.author?.handle}</b><div className="muted" style={{ fontSize: 12 }}>{new Date(post.created_at).toLocaleDateString('vi-VN')}</div></div>
          {uid !== post.author_id && <button className={'btn ' + (following ? 'btn-soft' : 'btn-dark')} onClick={follow}>{following ? 'Đang theo dõi' : 'Theo dõi'}</button>}
        </div>
        <div className="box row" style={{ padding: 18, gap: 18 }}>
          {post.hanzi && <Link href={`/hoc/${encodeURIComponent(post.hanzi)}`} className="han" style={{ fontSize: 72, lineHeight: 1, textDecoration: 'none' }}>{post.hanzi}</Link>}
          <div className="col" style={{ gap: 8 }}>
            {post.lines?.length ? <p className="poem" style={{ fontSize: 24, margin: 0, lineHeight: 1.35 }}>{post.lines[0]}<br />{post.lines[1]}</p> : post.body && <p style={{ margin: 0, fontSize: 17, lineHeight: 1.5 }}>{post.body}</p>}
            <PostMedia post={post} />
            <ToneVoteButton post={post} on={toneOn} onChange={setToneOn} />
            {post.url && <a href={post.url} target="_blank" rel="noopener noreferrer nofollow">{post.url}</a>}
            {post.is_lucbat && <span className="chip chip-teal" style={{ alignSelf: 'flex-start' }}>Chuẩn lục bát</span>}
          </div>
        </div>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <button className={'btn ' + (liked ? 'btn-primary' : 'btn-soft')} onClick={like}>{liked ? 'Đã thích' : 'Thích'} {post.like_count}</button>
          <button className="btn btn-soft" onClick={() => { navigator.clipboard?.writeText(window.location.href); setNote('Đã chép link'); }}>Chia sẻ</button>
          {post.hanzi && uid && <button className="btn btn-soft" disabled={used} onClick={async () => { await adoptPost(uid, post); setUsed(true); }}>{used ? 'Đang dùng câu này' : 'Dùng câu này'}</button>}
          {post.hanzi && <Link className="btn btn-soft" href={`/cau-nho/viet?chu=${encodeURIComponent(post.hanzi)}&remix=${post.id}`}>Viết phiên bản</Link>}
          {uid && uid !== post.author_id && <button className={'btn ' + (down ? 'btn-dark' : 'btn-soft')} onClick={async () => { setDown(!down); await toggleDownvote(uid, post.id, down); }}>▼ Không hữu ích</button>}
          {uid && uid !== post.author_id && <button className="btn btn-soft" onClick={async () => { await report(uid, 'post', post.id, 'user_report'); setNote('Đã báo cáo, cảm ơn bạn.'); }}>Báo cáo</button>}
          {note && <span className="muted" style={{ fontSize: 13 }}>{note}</span>}
        </div>
        <section className="box col" style={{ padding: 16 }}>
          <b>{list.length} bình luận</b>
          {list.map((c) => (
            <div key={c.id} className="row" style={{ alignItems: 'flex-start' }}>
              <Seal ch={c.author?.seal_char ?? '学'} size={30} />
              <div><b style={{ fontSize: 13 }}>@{c.author?.handle}</b><div style={{ fontSize: 14, lineHeight: 1.45, whiteSpace: 'pre-line' }}>{c.body}</div></div>
            </div>
          ))}
          <form onSubmit={send} className="row">
            <input className="input" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Viết bình luận hoặc câu của bạn" maxLength={1000} />
            <button className="btn btn-primary">Gửi</button>
          </form>
        </section>
      </div>
    </Shell>
  );
}
