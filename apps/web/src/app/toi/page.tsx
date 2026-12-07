'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { creatorTitle, scholarTitle } from '@xiu/core';
import { Shell, Flame, Seal } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { myCards } from '@/lib/data';
import { supabase } from '@/lib/supabase';

export default function ProfilePage() {
  const { session, profile, streak, isPro, refresh } = useAuth();
  const uid = session?.user.id;
  const [known, setKnown] = useState(0);
  const [points, setPoints] = useState(0);
  const [name, setName] = useState('');
  const [seal, setSeal] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!uid) return;
    myCards(uid).then((cs) => setKnown(cs.filter((c) => c.item_type === 'char' && c.stability >= 21).length));
    supabase().from('points').select('amount').eq('user_id', uid).then(({ data }) => setPoints((data ?? []).reduce((s: number, r: { amount: number }) => s + r.amount, 0)));
  }, [uid]);
  useEffect(() => { if (profile) { setName(profile.display_name); setSeal(profile.seal_char); } }, [profile]);

  if (!profile) return <Shell><p className="muted">Đang tải...</p></Shell>;
  const link = typeof window !== 'undefined' ? `${window.location.origin}/dang-nhap?moi=${profile.invite_code}` : '';

  return (
    <Shell>
      <div className="col" style={{ maxWidth: 640, gap: 16 }}>
        <div className="row"><Seal ch={profile.seal_char} size={64} /><div><h1 style={{ margin: 0, fontSize: 24 }}>{profile.display_name}</h1>
          <div className="poem" style={{ fontSize: 22, color: 'var(--seal)', fontStyle: 'normal', fontWeight: 600 }}>{scholarTitle(known >= 300 ? 2 : 1)}</div>
          <div className="muted" style={{ fontSize: 13 }}>@{profile.handle}{isPro ? ' · Pro' : ''} · {creatorTitle(points)} ({points} điểm Sáng tác)</div></div></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          <div className="box" style={{ padding: 12 }}><div style={{ fontSize: 22, fontWeight: 600 }}>{known}</div><div className="muted" style={{ fontSize: 12 }}>chữ đã thuộc</div></div>
          <Link href="/chuoi" className="box" style={{ padding: 12, textDecoration: 'none' }}><div className="row" style={{ gap: 4, fontSize: 22, fontWeight: 600 }}><Flame size={20} />{streak}</div><div className="muted" style={{ fontSize: 12 }}>ngày liên tục</div></Link>
          <div className="box" style={{ padding: 12 }}><div style={{ fontSize: 22, fontWeight: 600 }}>{profile.streak_freezes}</div><div className="muted" style={{ fontSize: 12 }}>lượt đóng băng</div></div>
        </div>
        <section className="box col" style={{ padding: 18 }}>
          <h2 style={{ margin: 0, fontSize: 17 }}>Mời bạn học cùng</h2>
          <p className="muted" style={{ margin: 0 }}>Bạn bè nhận <b style={{ color: 'var(--ink)' }}>14 ngày Pro</b>. Bạn nhận <b style={{ color: 'var(--ink)' }}>1 tháng Pro</b> khi họ đăng ký.</p>
          <div className="row"><b style={{ fontSize: 18, letterSpacing: '.08em' }} className="grow">{profile.invite_code}</b>
            <button className="btn btn-dark" onClick={() => { navigator.clipboard?.writeText(link); setCopied(true); }}>{copied ? 'Đã chép link' : 'Chép link mời'}</button></div>
        </section>
        <Link href="/xuong" className="row" style={{ padding: '14px 16px', borderRadius: 18, background: 'var(--ink)', color: 'var(--paper)', textDecoration: 'none' }}>
          <span className="han" style={{ fontSize: 22, color: 'var(--gold)' }}>班</span><div className="grow"><b>Xưởng sáng tạo</b><div style={{ fontSize: 12, color: '#cbbfaf' }}>Đăng video, mở lớp có phí, xem doanh thu</div></div>→
        </Link>
        <form className="box col" style={{ padding: 18 }} onSubmit={async (e) => {
          e.preventDefault();
          await supabase().from('profiles').update({ display_name: name.trim() || profile.display_name, seal_char: [...seal.trim()][0] ?? profile.seal_char }).eq('id', profile.id);
          refresh();
        }}>
          <h2 style={{ margin: 0, fontSize: 17 }}>Hồ sơ</h2>
          <label className="col" style={{ gap: 4, fontSize: 13 }}>Tên hiển thị<input className="input" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="col" style={{ gap: 4, fontSize: 13 }}>Chữ trên con dấu<input className="input han" value={seal} onChange={(e) => setSeal(e.target.value)} maxLength={2} style={{ width: 90, fontSize: 24 }} /></label>
          <div className="row"><button className="btn btn-primary">Lưu</button>{!isPro && <Link className="btn btn-soft" href="/pro">Xiu Pro</Link>}
            {profile.is_admin && <Link className="btn btn-soft" href="/quan-tri">Quản trị</Link>}
            <button type="button" className="btn btn-soft" onClick={() => supabase().auth.signOut()}>Đăng xuất</button></div>
        </form>
      </div>
    </Shell>
  );
}
