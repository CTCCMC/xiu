import Link from 'next/link';
import type { ReactNode } from 'react';
import { COMPANY, POLICIES } from '@/lib/company';

/** The public pages' top bar: the seal, the name, and the two doors in. */
export function SiteHeader() {
  return (
    <header className="site-head">
      <Link href="/" className="site-brand" aria-label="Xiu, trang chủ">
        <span className="seal" style={{ width: 34, height: 34, fontSize: 15, background: 'var(--seal)', color: '#fff6ee' }} aria-hidden>秀</span>
        <b>Xiu</b>
      </Link>
      <nav className="site-nav">
        <Link href="/#cach-hoc">Cách học</Link>
        <Link href="/#bang-gia">Bảng giá</Link>
        <Link href="/#hoi-dap">Hỏi đáp</Link>
      </nav>
      <div className="actions">
        <Link className="btn btn-soft btn-sm" href="/dang-nhap">Đăng nhập</Link>
        <Link className="btn btn-primary btn-sm" href="/dang-nhap">Học miễn phí</Link>
      </div>
    </header>
  );
}

/**
 * Who sells Xiu, on every public page. Vietnamese e-commerce rules ask a selling site to show the
 * company's name, address, tax code and contact, and to link its policies; this is that block.
 */
export function SiteFooter() {
  return (
    <footer className="site-foot">
      <div className="site-foot-grid">
        <div className="col" style={{ gap: 8 }}>
          <div className="row" style={{ gap: 10 }}>
            <span className="seal" style={{ width: 30, height: 30, fontSize: 13, background: 'var(--seal)', color: '#fff6ee' }} aria-hidden>秀</span>
            <b>Xiu</b>
          </div>
          <p className="poem" style={{ margin: 0, fontSize: 20 }}>Tiếng Trung, kiểu người Việt.</p>
        </div>
        <div className="col" style={{ gap: 6 }}>
          <b className="site-foot-h">Chính sách</b>
          {POLICIES.map((p) => <Link key={p.href} href={p.href}>{p.label}</Link>)}
        </div>
        <div className="col" style={{ gap: 6 }}>
          <b className="site-foot-h">Đơn vị chủ quản</b>
          <span>{COMPANY.legalName}</span>
          <span>Mã số thuế: {COMPANY.taxCode}</span>
          <span>Địa chỉ: {COMPANY.address}</span>
          <span>Người đại diện: {COMPANY.representative}</span>
          <span>Email: <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></span>
          {COMPANY.phone && <span>Điện thoại: <a href={`tel:${COMPANY.phone.replace(/\s/g, '')}`}>{COMPANY.phone}</a></span>}
        </div>
      </div>
      <div className="site-foot-base">© {new Date().getFullYear()} {COMPANY.englishName}</div>
    </footer>
  );
}

/** A policy page: the same header and footer, one readable column, the date it last changed. */
export function LegalPage({ title, updated, intro, children }: { title: string; updated: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="site">
      <SiteHeader />
      <main className="legal">
        <h1>{title}</h1>
        <p className="muted" style={{ marginTop: -6 }}>Cập nhật lần cuối: {updated}</p>
        {intro && <div className="legal-intro">{intro}</div>}
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
