'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { DAILY_NEW_CHOICES, FREE_NEW_PER_DAY, creatorTitle, reviewLoadEstimate, scholarTitle } from '@xiu/core';
import { Shell, Flame, Seal } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { dailyNewGoal, myCards, setDailyNew } from '@/lib/data';
import { supabase } from '@/lib/supabase';
import { sealBg, setExamDate } from '@/lib/more';

export default function ProfilePage() {
  const { session, profile, streak, isPro, refresh } = useAuth();
  const uid = session?.user.id;
  const [known, setKnown] = useState(0);
  const [points, setPoints] = useState(0);
  const [name, setName] = useState('');
  const [seal, setSeal] = useState('');
  const [copied, setCopied] = useState(false);
  const [goal, setGoal] = useState<number | null>(null);

  useEffect(() => {
    if (!uid) return;
    myCards(uid).then((cs) => setKnown(cs.filter((c) => c.item_type === 'char' && c.stability >= 21).length));
    supabase().from('points').select('amount').eq('user_id', uid).then(({ data }) => setPoints((data ?? []).reduce((s: number, r: { amount: number }) => s + r.amount, 0)));
    dailyNewGoal(uid).then(setGoal);
  }, [uid]);
  useEffect(() => { if (profile) { setName(profile.display_name); setSeal(profile.seal_char); } }, [profile]);

  if (!profile) return <Shell><p className="muted">Đang tải...</p></Shell>;
  const link = typeof window !== 'undefined' ? `${window.location.origin}/dang-nhap?moi=${profile.invite_code}` : '';

  return (
    <Shell>
      <div className="page page-narrow">
        <div className="row"><Seal ch={profile.seal_char} size={64} bg={sealBg(profile.seal_style)} /><div><h1 style={{ margin: 0, fontSize: 24 }}>{profile.display_name}</h1>
          <div className="poem" style={{ fontSize: 22, color: 'var(--seal)', fontStyle: 'normal', fontWeight: 600 }}>{scholarTitle(known >= 300 ? 2 : 1)}</div>
          <div className="muted" style={{ fontSize: 13 }}>@{profile.handle}{isPro ? ' · Pro' : ''} · {creatorTitle(points)} ({points} điểm Sáng tác)</div></div></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          <div className="box" style={{ padding: 12 }}><div style={{ fontSize: 22, fontWeight: 600 }}>{known}</div><div className="muted" style={{ fontSize: 12 }}>chữ đã thuộc</div></div>
          <Link href="/chuoi" className="box" style={{ padding: 12, textDecoration: 'none' }}><div className="row" style={{ gap: 4, fontSize: 22, fontWeight: 600 }}><Flame size={20} />{streak}</div><div className="muted" style={{ fontSize: 12 }}>ngày liên tục</div></Link>
          <div className="box" style={{ padding: 12 }}><div style={{ fontSize: 22, fontWeight: 600 }}>{profile.streak_freezes}</div><div className="muted" style={{ fontSize: 12 }}>lượt đóng băng</div></div>
        </div>
        <section className="box col" style={{ padding: 18 }}>
          <h2 className="section-title">Mời bạn học cùng</h2>
          <p className="muted" style={{ margin: 0 }}>Bạn bè nhận <b style={{ color: 'var(--ink)' }}>14 ngày Pro</b>. Bạn nhận <b style={{ color: 'var(--ink)' }}>1 tháng Pro</b> khi họ đăng ký.</p>
          <div className="row"><b style={{ fontSize: 18, letterSpacing: '.08em' }} className="grow">{profile.invite_code}</b>
            <button className="btn btn-dark" onClick={() => { navigator.clipboard?.writeText(link); setCopied(true); }}>{copied ? 'Đã chép link' : 'Chép link mời'}</button></div>
        </section>
        <section className="col" style={{ gap: 8 }}>
          <h2 className="section-title">Khám phá</h2>
          <div className="tiles">
            {[
              ['/chuoi', '火', 'Chuỗi ngày', 'Chuỗi đôi, đóng băng'],
              ['/thu-phong', '书', 'Thư phòng', 'Học nhóm 3 đến 5 người'],
              ['/phong-thi', '试', 'Phòng thi Live', 'Chủ nhật 20:00'],
              ['/ban-do', '图', 'Bản đồ chữ', 'Biển hiệu quanh bạn'],
              ['/lop', '班', 'Lớp học', 'Lớp của người dạy'],
              ['/cau-nho', '诗', 'Câu nhớ', 'Câu mới của mọi người'],
              ['/qua', '礼', 'Quà và con dấu', 'Tặng bạn, đổi con dấu'],
              ['/wrapped', '秀', 'Xiu Wrapped', 'Tổng kết tháng và năm'],
            ].map(([href, g, t, sub]) => (
              <Link key={href} href={href} className="tile">
                <span className="g" aria-hidden>{g}</span>
                <span className="col" style={{ gap: 2, minWidth: 0 }}><b>{t}</b><span className="muted" style={{ fontSize: 12 }}>{sub}</span></span>
              </Link>
            ))}
          </div>
        </section>
        <section id="nguoi-cua-ban" className="box row" style={{ padding: 18, gap: 12, flexWrap: 'wrap' }}>
          <div className="col grow" style={{ gap: 2 }}>
            <h2 className="section-title">Người của bạn</h2>
            <span className="muted" style={{ fontSize: 14 }}>Đổi nhân vật cổ tích của Xiu sang người bạn quen. Mọi cảnh và câu nhớ dùng người của bạn.</span>
          </div>
          <Link className="btn btn-soft" href="/nhap-mon?buoc=6">Đổi người</Link>
          <Link className="btn btn-soft" href="/nhap-mon?buoc=1">Xem lại hệ thống</Link>
        </section>
        <section id="chu-moi" className="box col" style={{ padding: 18, gap: 10 }}>
          <h2 className="section-title">Mỗi ngày học bao nhiêu chữ mới?</h2>
          <div className="seg" role="radiogroup" aria-label="Số chữ mới mỗi ngày">
            {DAILY_NEW_CHOICES.map((n) => {
              const locked = !isPro && n > FREE_NEW_PER_DAY;
              return (
                <button key={n} role="radio" aria-checked={goal === n} disabled={locked}
                  onClick={async () => { setGoal(n); await setDailyNew(profile.id, n); }}
                  title={locked ? 'Cần Pro' : undefined}>{n}{locked ? ' · Pro' : ''}</button>
              );
            })}
          </div>
          {goal !== null && (
            <span className="muted" style={{ fontSize: 13 }}>
              Sau khoảng một tháng, mỗi ngày bạn sẽ có chừng {reviewLoadEstimate(isPro ? goal : Math.min(goal, FREE_NEW_PER_DAY))} lượt ôn.
              Học đều mỗi ngày quan trọng hơn học nhiều. Nếu thấy ôn không kịp, giảm số chữ mới trước.
            </span>
          )}
        </section>
        <section id="ngay-thi" className="box col" style={{ padding: 18, gap: 8 }}>
          <h2 className="section-title">Ngày thi HSK của bạn</h2>
          <div className="row" style={{ gap: 8 }}>
            <input type="date" className="input" style={{ maxWidth: 200 }} defaultValue={profile.exam_date ?? ''} onChange={async (e) => { await setExamDate(profile.id, e.target.value || null); refresh(); }} />
            {profile.exam_date && <button className="btn btn-soft" onClick={async () => { await setExamDate(profile.id, null); refresh(); }}>Xoá</button>}
          </div>
          <span className="muted" style={{ fontSize: 12 }}>Xiu sẽ đếm ngược trên trang chủ.</span>
        </section>
        <Link href="/xuong" className="row" style={{ padding: '14px 16px', borderRadius: 18, background: 'var(--ink)', color: 'var(--paper)', textDecoration: 'none' }}>
          <span className="han" style={{ fontSize: 22, color: 'var(--gold)' }}>班</span><div className="grow"><b>Xưởng sáng tạo</b><div style={{ fontSize: 12, color: '#cbbfaf' }}>Đăng video, mở lớp có phí, xem doanh thu</div></div>→
        </Link>
        <form className="box col" style={{ padding: 18 }} onSubmit={async (e) => {
          e.preventDefault();
          await supabase().from('profiles').update({ display_name: name.trim() || profile.display_name, seal_char: [...seal.trim()][0] ?? profile.seal_char }).eq('id', profile.id);
          refresh();
        }}>
          <h2 className="section-title">Hồ sơ</h2>
          <label className="col" style={{ gap: 4, fontSize: 13 }}>Tên hiển thị<input className="input" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="col" style={{ gap: 4, fontSize: 13 }}>Chữ trên con dấu<input className="input han" value={seal} onChange={(e) => setSeal(e.target.value)} maxLength={2} style={{ width: 90, fontSize: 24 }} /></label>
          <div className="actions"><button className="btn btn-primary">Lưu</button>{!isPro && <Link className="btn btn-soft" href="/pro">Xiu Pro</Link>}
            {profile.is_admin && <Link className="btn btn-soft" href="/quan-tri">Quản trị</Link>}
            <button type="button" className="btn btn-soft" style={{ marginLeft: 'auto' }} onClick={() => supabase().auth.signOut()}>Đăng xuất</button></div>
        </form>
      </div>
    </Shell>
  );
}
