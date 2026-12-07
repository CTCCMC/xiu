'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Character, Post } from '@xiu/core';
import { PageHeader } from '@/components/PageHeader';
import { Shell } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { allCharacters, postsFor } from '@/lib/data';
import { supabase } from '@/lib/supabase';

type Tab = 'content' | 'defaults' | 'creators' | 'classes' | 'reports';

export default function AdminPage() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<Tab>('content');
  if (!profile) return <Shell><p className="muted">Đang tải...</p></Shell>;
  if (!profile.is_admin) return <Shell><div className="page"><PageHeader title="Quản trị" sub="Trang này chỉ dành cho quản trị viên của Xiu." /></div></Shell>;
  return (
    <Shell>
      <div className="page page-wide">
        <PageHeader title="Quản trị" />
        <div className="seg" role="tablist">
          {([['content', 'Duyệt nội dung'], ['defaults', 'Câu nhớ mặc định'], ['creators', 'Người dạy'], ['classes', 'Lớp chờ duyệt'], ['reports', 'Báo cáo']] as [Tab, string][]).map(([t, l]) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{l}</button>
          ))}
        </div>
        {tab === 'content' && <ContentReview />}
        {tab === 'defaults' && <Defaults />}
        {tab === 'creators' && <Creators />}
        {tab === 'classes' && <Classes />}
        {tab === 'reports' && <Reports />}
      </div>
    </Shell>
  );
}

function ContentReview() {
  const [chars, setChars] = useState<Character[]>([]);
  const [filter, setFilter] = useState<'draft' | 'all'>('draft');
  useEffect(() => { allCharacters().then(setChars); }, []);
  const list = chars.filter((c) => filter === 'all' || c.status === 'draft').slice(0, 200);
  return (
    <div className="col">
      <div className="row"><span className="muted grow">{chars.filter((c) => c.status === 'reviewed').length} / {chars.length} chữ đã duyệt</span>
        <button className="btn btn-soft" onClick={() => setFilter(filter === 'draft' ? 'all' : 'draft')}>{filter === 'draft' ? 'Xem tất cả' : 'Chỉ chữ nháp'}</button></div>
      {list.map((c) => (
        <div key={c.hanzi} className="box row" style={{ padding: 12 }}>
          <span className="han" style={{ fontSize: 34, width: 50 }}>{c.hanzi}</span>
          <div className="grow" style={{ fontSize: 13 }}>
            <b>{c.pinyin}</b> · {c.hanviet} · {c.meaning}
            <div className="muted">{c.components.map((x) => `${x.glyph} ${x.name ?? '?'}`).join(' + ')} · {c.scene ? `${c.scene.person} / ${c.scene.place} / ${c.scene.spot}` : 'chưa có cảnh âm'}</div>
          </div>
          <button className={'btn ' + (c.status === 'reviewed' ? 'btn-soft' : 'btn-primary')} onClick={async () => {
            const next = c.status !== 'reviewed';
            await supabase().rpc('admin_mark_reviewed', { p_kind: 'char', p_key: c.hanzi, p_reviewed: next });
            setChars(chars.map((x) => (x.hanzi === c.hanzi ? { ...x, status: next ? 'reviewed' : 'draft' } : x)));
          }}>{c.status === 'reviewed' ? 'Bỏ duyệt' : 'Duyệt'}</button>
        </div>
      ))}
      <p className="muted" style={{ fontSize: 12 }}>Sửa nội dung trong file content/source và chạy lại content/build.py, rồi seed. Bảng tính duyệt vẫn dùng được song song.</p>
    </div>
  );
}

function Defaults() {
  const [hanzi, setHanzi] = useState('');
  const [posts, setPosts] = useState<Post[]>([]);
  const [msg, setMsg] = useState('');
  return (
    <div className="col">
      <form className="row" onSubmit={async (e) => { e.preventDefault(); setPosts(await postsFor(hanzi.trim(), 20)); }}>
        <input className="input han" style={{ width: 90, fontSize: 24 }} value={hanzi} onChange={(e) => setHanzi(e.target.value)} placeholder="字" />
        <button className="btn btn-dark">Xem câu nhớ</button>
      </form>
      {posts.map((p) => (
        <div key={p.id} className="box row" style={{ padding: 12 }}>
          <div className="grow">{p.lines?.length ? <span className="poem" style={{ fontSize: 18 }}>{p.lines.join(' / ')}</span> : p.body}<div className="muted" style={{ fontSize: 12 }}>@{p.author?.handle} · {p.like_count} thích · {p.use_count} dùng</div></div>
          <button className="btn btn-primary" onClick={async () => { const { error } = await supabase().rpc('admin_set_default', { p_hanzi: p.hanzi, p_post: p.id }); setMsg(error ? error.message : `Đã đặt mặc định cho ${p.hanzi}, tác giả +50 điểm`); }}>Đặt mặc định</button>
        </div>
      ))}
      {msg && <span className="chip chip-teal">{msg}</span>}
    </div>
  );
}

function Creators() {
  const [apps, setApps] = useState<{ user_id: string; proof: string; links: string | null; status: string; profile: { handle: string; display_name: string } }[]>([]);
  const load = () => supabase().from('creator_applications').select('*, profile:profiles(handle, display_name)').eq('status', 'pending').then(({ data }) => setApps((data ?? []) as typeof apps));
  useEffect(() => { load(); }, []);
  return (
    <div className="col">
      {apps.length === 0 && <p className="muted">Không có hồ sơ chờ duyệt.</p>}
      {apps.map((a) => (
        <div key={a.user_id} className="box col" style={{ padding: 14 }}>
          <b>{a.profile?.display_name} @{a.profile?.handle}</b><div style={{ whiteSpace: 'pre-line', fontSize: 14 }}>{a.proof}</div>{a.links && <div className="muted">{a.links}</div>}
          <div className="row">
            <button className="btn btn-primary" onClick={async () => { await supabase().rpc('admin_verify_creator', { p_user: a.user_id, p_verified: true }); load(); }}>Xác minh</button>
            <button className="btn btn-soft" onClick={async () => { await supabase().rpc('admin_verify_creator', { p_user: a.user_id, p_verified: false }); load(); }}>Từ chối</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function Classes() {
  const [rows, setRows] = useState<{ id: string; slug: string; title: string; status: string; price_vnd: number }[]>([]);
  const load = () => supabase().from('classes').select('id, slug, title, status, price_vnd').in('status', ['review', 'live', 'paused']).order('created_at').then(({ data }) => setRows(data ?? []));
  useEffect(() => { load(); }, []);
  return (
    <div className="col">
      {rows.map((c) => (
        <div key={c.id} className="box row" style={{ padding: 12 }}>
          <div className="grow"><Link href={`/lop/${c.slug}`}><b>{c.title}</b></Link><div className="muted" style={{ fontSize: 12 }}>{c.status} · {c.price_vnd.toLocaleString('vi-VN')}đ</div></div>
          {c.status !== 'live' && <button className="btn btn-primary" onClick={async () => { await supabase().rpc('admin_set_class_status', { p_class: c.id, p_status: 'live' }); load(); }}>Cho bán</button>}
          {c.status === 'live' && <button className="btn btn-soft" onClick={async () => { await supabase().rpc('admin_set_class_status', { p_class: c.id, p_status: 'paused' }); load(); }}>Tạm dừng</button>}
          {c.status === 'review' && <button className="btn btn-soft" onClick={async () => { await supabase().rpc('admin_set_class_status', { p_class: c.id, p_status: 'draft' }); load(); }}>Trả về nháp</button>}
        </div>
      ))}
    </div>
  );
}

function Reports() {
  const [rows, setRows] = useState<{ id: number; target_type: string; target_id: string; reason: string; created_at: string }[]>([]);
  const load = () => supabase().from('reports').select('*').eq('resolved', false).order('created_at').then(({ data }) => setRows(data ?? []));
  useEffect(() => { load(); }, []);
  return (
    <div className="col">
      {rows.length === 0 && <p className="muted">Không có báo cáo mới.</p>}
      {rows.map((r) => (
        <div key={r.id} className="box row" style={{ padding: 12 }}>
          <div className="grow">{r.target_type} {r.target_type === 'post' && <Link href={`/cau-nho/${r.target_id}`}>mở</Link>} · {r.reason}</div>
          <button className="btn btn-primary" onClick={async () => { await supabase().rpc('admin_moderate', { p_type: r.target_type, p_id: r.target_id, p_status: 'hidden' }); load(); }}>Ẩn</button>
          <button className="btn btn-soft" onClick={async () => { await supabase().rpc('admin_moderate', { p_type: r.target_type, p_id: r.target_id, p_status: 'visible' }); load(); }}>Giữ</button>
        </div>
      ))}
    </div>
  );
}
