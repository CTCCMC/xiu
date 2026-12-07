'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { formatVnd } from '@xiu/core';
import { Shell, Seal } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { startCheckout } from '@/lib/checkout';
import { supabase } from '@/lib/supabase';

interface Cls { id: string; slug: string; title: string; description: string | null; cover_glyph: string; price_vnd: number; rating_avg: number | null; rating_count: number; student_count: number; creator_id: string; creator: { display_name: string; handle: string; seal_char: string; creator_verified: boolean } }
interface Lesson { id: string; position: number; title: string; duration_s: number | null; is_trial: boolean }

export default function ClassPage() {
  const { slug } = useParams<{ slug: string }>();
  const { session, isPro } = useAuth();
  const uid = session?.user.id;
  const [c, setC] = useState<Cls | null | undefined>(undefined);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [enrolled, setEnrolled] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const sb = supabase();
      const { data } = await sb.from('classes').select('*, creator:profiles!classes_creator_id_fkey(display_name, handle, seal_char, creator_verified)').eq('slug', slug).maybeSingle();
      setC(data as Cls | null);
      if (!data) return;
      const { data: ls } = await sb.from('class_lessons').select('id, position, title, duration_s, is_trial').eq('class_id', data.id).order('position');
      setLessons((ls ?? []) as Lesson[]);
      if (uid) {
        const { data: e } = await sb.from('enrollments').select('class_id').eq('class_id', data.id).eq('user_id', uid).maybeSingle();
        setEnrolled(!!e || data.creator_id === uid);
      }
    })();
  }, [slug, uid]);

  if (c === undefined) return <Shell requireAuth={false}><p className="muted">Đang tải...</p></Shell>;
  if (!c) return <Shell requireAuth={false}><p>Không tìm thấy lớp này.</p></Shell>;
  const price = isPro ? Math.round(c.price_vnd * 0.8) : c.price_vnd;
  const ref = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('ref') ?? undefined : undefined;

  return (
    <Shell requireAuth={false}>
      <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap', maxWidth: 1100 }}>
        <div className="col grow" style={{ minWidth: 320, gap: 16 }}>
          <div className="han" style={{ height: 280, borderRadius: 20, background: 'linear-gradient(160deg,#3a3129,#1f1a16)', color: '#f6f1e7', position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'flex-end', padding: 24 }}>
            <span style={{ position: 'absolute', right: 30, top: 20, fontSize: 170, opacity: .14 }}>{c.cover_glyph}</span>
            <h1 style={{ margin: 0, fontFamily: 'var(--sans)', fontSize: 28 }}>{c.title}</h1>
          </div>
          <div className="row"><Seal ch={c.creator.seal_char} size={44} bg="var(--teal)" /><div className="grow"><b>{c.creator.display_name}</b>{c.creator.creator_verified && <span className="chip chip-teal" style={{ marginLeft: 6 }}>Đã xác minh</span>}<div className="muted" style={{ fontSize: 13 }}>{c.rating_avg ?? 'Chưa có đánh giá'} · {c.student_count} học viên</div></div></div>
          {c.description && <p style={{ lineHeight: 1.6, margin: 0 }}>{c.description}</p>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 10 }}>
            {lessons.map((l) => {
              const open = enrolled || l.is_trial;
              const inner = (<><span className="muted" style={{ width: 26, fontWeight: 700 }}>{String(l.position).padStart(2, '0')}</span><div className="grow"><div style={{ fontWeight: 600 }}>{l.title}</div><div className="muted" style={{ fontSize: 12 }}>{l.duration_s ? `${Math.floor(l.duration_s / 60)}:${String(l.duration_s % 60).padStart(2, '0')}` : 'Video'}</div></div><span style={{ fontSize: 12, fontWeight: 700, color: open ? 'var(--teal)' : 'var(--ink-3)' }}>{enrolled ? 'Học' : l.is_trial ? 'Học thử' : 'Khoá'}</span></>);
              return open && uid ? <Link key={l.id} href={`/lop/${c.slug}/bai/${l.id}`} className="box row" style={{ padding: '12px 14px', textDecoration: 'none' }}>{inner}</Link>
                : <div key={l.id} className="box row" style={{ padding: '12px 14px' }}>{inner}</div>;
            })}
          </div>
        </div>
        <aside style={{ width: 380, flex: 'none' }} aria-label="Thanh toán">
          <div className="box col" style={{ padding: 22, position: 'sticky', top: 20 }}>
            {enrolled ? <><b style={{ fontSize: 20 }}>Bạn đã vào lớp này</b><p className="muted" style={{ margin: 0 }}>Mở bài bất kỳ bên trái. Thẻ ôn của lớp tự vào lịch ôn tập.</p></> : (
              <>
                <div className="row" style={{ alignItems: 'baseline' }}><span style={{ fontSize: 30, fontWeight: 700 }}>{formatVnd(price)}</span>{isPro && <span className="muted" style={{ textDecoration: 'line-through' }}>{formatVnd(c.price_vnd)}</span>}</div>
                <div className="muted" style={{ fontSize: 13 }}>Trọn đời · {lessons.length} bài · thẻ ôn vào lịch FSRS{isPro ? ' · đã giảm 20% cho Pro' : ''}</div>
                <button className="btn btn-primary btn-lg btn-block" disabled={busy || !uid} onClick={async () => {
                  setBusy(true); setMsg('');
                  try { const r = await startCheckout({ kind: 'class', classId: c.id, ref }); if (r.pending) setMsg(r.message ?? ''); } catch (e) { setMsg(e instanceof Error ? e.message : 'Lỗi'); }
                  setBusy(false);
                }}>{uid ? `Thanh toán ${formatVnd(price)}` : 'Đăng nhập để mua'}</button>
                {!uid && <Link className="btn btn-soft btn-block" href={`/dang-nhap?next=/lop/${c.slug}`}>Đăng nhập</Link>}
                <div className="muted" style={{ fontSize: 12, lineHeight: 1.5 }}>Chuyển khoản VietQR, ví hoặc thẻ. Hoàn tiền trong 14 ngày nếu học chưa quá 3 bài. Mua xong, mở app Xiu cùng tài khoản là thấy lớp.</div>
                {msg && <div className="chip chip-warn">{msg}</div>}
              </>
            )}
          </div>
        </aside>
      </div>
    </Shell>
  );
}
