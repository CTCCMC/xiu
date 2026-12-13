'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { claimMilestones } from '@/lib/more';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { PageReveal } from '@/components/motion';

/** Phone-width bottom bar: the same 5 places as the app's tabs. Everything else is reached from Tôi. */
const TABS = [
  { href: '/', label: 'Học', g: '学' },
  { href: '/on-tap', label: 'Ôn tập', g: '温' },
  { href: '/luot', label: 'Lướt', g: '滑' },
  { href: '/bang-vang', label: 'Bảng vàng', g: '榜' },
  { href: '/toi', label: 'Tôi', g: '我' },
];

export const NAV = [
  { href: '/', label: 'Học', g: '学' },
  { href: '/on-tap', label: 'Ôn tập', g: '温' },
  { href: '/nhap-mon', label: 'Hệ thống âm', g: '音' },
  { href: '/lop', label: 'Lớp học', g: '班' },
  { href: '/luot', label: 'Lướt', g: '滑' },
  { href: '/bang-vang', label: 'Bảng vàng', g: '榜' },
  { href: '/thu-phong', label: 'Thư phòng', g: '书' },
  { href: '/phong-thi', label: 'Phòng thi Live', g: '试' },
  { href: '/ban-do', label: 'Bản đồ chữ', g: '图' },
  { href: '/xuong', label: 'Xưởng sáng tạo', g: '创' },
  { href: '/toi', label: 'Tôi', g: '我' },
];

export function Shell({ children, requireAuth = true }: { children: React.ReactNode; requireAuth?: boolean }) {
  const path = usePathname();
  const router = useRouter();
  const { session, loading, streak } = useAuth();

  useEffect(() => {
    if (requireAuth && !loading && !session) router.replace(`/dang-nhap?next=${encodeURIComponent(path)}`);
  }, [requireAuth, loading, session, router, path]);

  return (
    <div className="shell">
      <nav className="nav" aria-label="Điều hướng chính">
        <Link href="/" className="logo">
          <span className="seal" style={{ width: 36, height: 36, fontSize: 20 }} aria-hidden>秀</span>
          <span style={{ fontSize: 20, fontWeight: 700 }}>Xiu</span>
        </Link>
        {NAV.map((n) => {
          const on = n.href === '/' ? path === '/' : path.startsWith(n.href);
          return (
            <Link key={n.href} href={n.href} className={'item' + (on ? ' on' : '')} aria-current={on ? 'page' : undefined}>
              <span className="g" aria-hidden>{n.g}</span>{n.label}
            </Link>
          );
        })}
        {session && (
          <Link href="/chuoi" className="item" style={{ marginTop: 8 }}>
            <Flame size={20} /> {streak} ngày
          </Link>
        )}
        <div className="note" style={{ marginTop: 'auto', padding: 14, borderRadius: 14, background: 'var(--ink)', color: 'var(--paper)', fontSize: 13, lineHeight: 1.5 }}>
          Cùng tài khoản trên app và web. Tiến độ, chuỗi ngày và lớp đã mua đồng bộ ngay.
        </div>
      </nav>
      <header className="topbar">
        <Link href="/" className="row" style={{ gap: 8, textDecoration: 'none' }}>
          <span className="seal" style={{ width: 30, height: 30, fontSize: 17 }} aria-hidden>秀</span>
          <b style={{ fontSize: 18 }}>Xiu</b>
        </Link>
        {session && <Link href="/chuoi" className="chip chip-lg"><Flame size={16} /> {streak} ngày</Link>}
      </header>
      <nav className="tabbar" aria-label="Điều hướng nhanh">
        {TABS.map((n) => {
          const on = n.href === '/' ? path === '/' : path.startsWith(n.href);
          return (
            <Link key={n.href} href={n.href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
              <span className="g" aria-hidden>{n.g}</span>{n.label}
            </Link>
          );
        })}
      </nav>
      {session && <Toasts uid={session.user.id} />}
      <main className="main"><PageReveal />{requireAuth && !session ? <p className="muted">Đang tải...</p> : children}</main>
    </div>
  );
}

export function Flame({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.6 1 2.5 2 3 .5-3-.5-6 .5-9z" fill="#E0533B" />
      <path d="M12 13c.6 1.4 2 2 2 3.6a2 2 0 0 1-4 0c0-1 .6-1.6 1-2 .3.6.6.9 1 1 .1-1.2-.2-1.8 0-2.6z" fill="#E7B651" />
    </svg>
  );
}

export function Seal({ ch, size = 40, bg = 'var(--seal)', fg = '#fff6ee' }: { ch: string; size?: number; bg?: string; fg?: string }) {
  return <span className="seal" style={{ width: size, height: size, fontSize: size * 0.45, background: bg, color: fg }} aria-hidden>{ch}</span>;
}

let checked = false;
/** Once per visit: grant earned milestone items and tell the user about new gifts. */
function Toasts({ uid }: { uid: string }) {
  const [text, setText] = useState('');
  useEffect(() => {
    if (checked) return;
    checked = true;
    (async () => {
      const got = await claimMilestones().catch(() => []);
      const { count } = await supabase().from('gifts').select('*', { count: 'exact', head: true }).eq('to_user', uid).is('seen_at', null);
      if (got.length) setText(`Bạn vừa mở khoá ${got.length} món mới trong Tủ đồ!`);
      else if (count) setText(`Bạn có ${count} món quà mới!`);
    })();
  }, [uid]);
  if (!text) return null;
  return (
    <Link href="/qua" onClick={() => setText('')} className="rise" style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 50, background: 'var(--ink)', color: 'var(--paper)', padding: '14px 18px', borderRadius: 16, boxShadow: '0 12px 30px rgba(0,0,0,.25)', textDecoration: 'none', fontWeight: 600 }}>
      🎁 {text}
    </Link>
  );
}
