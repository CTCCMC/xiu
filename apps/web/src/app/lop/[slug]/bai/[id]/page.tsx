'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Shell } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { gradeItem } from '@/lib/data';
import { supabase } from '@/lib/supabase';

interface Media { video_url: string | null; transcript: string | null; cards: { front: string; back: string; pinyin?: string }[] }

export default function LessonPlayer() {
  const { slug, id } = useParams<{ slug: string; id: string }>();
  const { session } = useAuth();
  const uid = session?.user.id;
  const [title, setTitle] = useState('');
  const [media, setMedia] = useState<Media | null | undefined>(undefined);
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const sb = supabase();
      const { data: l } = await sb.from('class_lessons').select('title').eq('id', id).maybeSingle();
      setTitle(l?.title ?? '');
      const { data } = await sb.rpc('lesson_media', { lesson: id });
      const m = (data?.[0] ?? null) as Media | null;
      setMedia(m);
      if (m?.video_url) {
        if (/^https?:/.test(m.video_url)) setVideoSrc(m.video_url);
        else {
          const { data: signed } = await sb.storage.from('class-media').createSignedUrl(m.video_url, 3600);
          setVideoSrc(signed?.signedUrl ?? null);
        }
      }
    })();
  }, [id, uid]);

  if (media === undefined) return <Shell><p className="muted">Đang tải...</p></Shell>;
  if (!media) return <Shell><div className="box col" style={{ padding: 24 }}><b>Bài này cần mua lớp.</b><Link className="btn btn-primary" href={`/lop/${slug}`}>Xem lớp</Link></div></Shell>;

  return (
    <Shell>
      <div className="col" style={{ gap: 14 }}>
        <Link href={`/lop/${slug}`} className="muted" style={{ textDecoration: 'none' }}>← Về lớp</Link>
        <h1 style={{ margin: 0, fontSize: 22 }}>{title}</h1>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20 }}>
          <div className="col">
            {videoSrc ? <video src={videoSrc} controls playsInline style={{ width: '100%', borderRadius: 16, background: '#000' }} /> : <div className="box" style={{ padding: 20 }}>Video đang được xử lý.</div>}
          </div>
          <div className="col">
            {media.transcript && <section className="box" style={{ padding: 16, whiteSpace: 'pre-line', lineHeight: 1.6, maxHeight: 360, overflow: 'auto' }}>{media.transcript}</section>}
            {media.cards.length > 0 && (
              <section className="box col" style={{ padding: 16 }}>
                <b>{media.cards.length} thẻ ôn của bài</b>
                {media.cards.map((c, i) => <div key={i} className="row"><span className="han" style={{ fontSize: 20 }}>{c.front}</span><span className="muted">{c.pinyin} · {c.back}</span></div>)}
                <button className="btn btn-primary" disabled={added || !uid} onClick={async () => {
                  for (let i = 0; i < media.cards.length; i++) await gradeItem(uid!, 'class', `${id}:${i}`, 3, { mode: 'class' });
                  setAdded(true);
                }}>{added ? 'Đã thêm vào ôn tập' : 'Thêm thẻ vào ôn tập'}</button>
              </section>
            )}
          </div>
        </div>
      </div>
    </Shell>
  );
}
