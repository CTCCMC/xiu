'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatVnd } from '@xiu/core';
import { Shell } from '@/components/Shell';
import { supabase } from '@/lib/supabase';

interface ClassRow { id: string; slug: string; title: string; cover_glyph: string; price_vnd: number; rating_avg: number | null; student_count: number; creator: { display_name: string } }

export default function ClassesPage() {
  const [rows, setRows] = useState<ClassRow[] | null>(null);
  useEffect(() => {
    supabase().from('classes').select('id, slug, title, cover_glyph, price_vnd, rating_avg, student_count, creator:profiles!classes_creator_id_fkey(display_name)')
      .eq('status', 'live').order('student_count', { ascending: false }).then(({ data }) => setRows((data ?? []) as unknown as ClassRow[]));
  }, []);
  return (
    <Shell requireAuth={false}>
      <div className="col">
        <h1 style={{ margin: 0, fontSize: 22 }}>Lớp học</h1>
        <p className="muted" style={{ margin: 0 }}>Lớp của người dạy đã xác minh. Mỗi bài có thẻ ôn tự vào lịch ôn tập của bạn.</p>
        {rows === null ? <p className="muted">Đang tải...</p> : rows.length === 0 ? (
          <div className="box" style={{ padding: 20 }}>Chưa có lớp nào đang mở. Bạn là người dạy? <Link href="/xuong">Mở lớp đầu tiên</Link></div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
            {rows.map((c) => (
              <Link key={c.id} href={`/lop/${c.slug}`} className="box" style={{ overflow: 'hidden', textDecoration: 'none' }}>
                <div className="han" style={{ height: 120, background: 'linear-gradient(160deg,#3a3129,#1f1a16)', color: '#f6f1e7', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 54 }}>{c.cover_glyph}</div>
                <div style={{ padding: 14 }}><b>{c.title}</b><div className="muted" style={{ fontSize: 13 }}>{c.creator?.display_name} · {c.rating_avg ?? 'mới'} · {c.student_count} học viên</div><div style={{ fontWeight: 700, marginTop: 6 }}>{formatVnd(c.price_vnd)}</div></div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </Shell>
  );
}
