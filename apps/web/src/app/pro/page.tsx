'use client';
import { useState } from 'react';
import { formatVnd } from '@xiu/core';
import { PageHeader } from '@/components/PageHeader';
import { Shell, Seal } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { startCheckout } from '@/lib/checkout';

const BENEFITS = ['Không quảng cáo', 'HSK 2 đến 9', 'Chữ mới không giới hạn mỗi ngày', 'Đọc ngắn và Nghe không giới hạn', 'Chấm thanh điệu khi đọc câu', 'Thi thử HSK 3.0', 'Giảm 20% mọi lớp học', '2 lượt đóng băng chuỗi mỗi tuần'];

export default function ProPage() {
  const { isPro } = useAuth();
  const [plan, setPlan] = useState<'pro_year' | 'pro_month'>('pro_year');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Shell>
      <div className="page page-narrow">
        <PageHeader title="Xiu Pro" sub="Học không giới hạn, không quảng cáo. Huỷ bất cứ lúc nào." />
        <div className="col" style={{ borderRadius: 22, background: 'var(--ink)', color: 'var(--paper)', padding: 22, gap: 14 }}>
          <div className="row"><Seal ch="秀" size={36} /><b style={{ fontSize: 18 }}>Bạn nhận được</b>{isPro && <span className="chip chip-teal">Đang dùng</span>}</div>
          <ul style={{ margin: 0, paddingLeft: 18, color: '#cbbfaf', lineHeight: 1.8 }}>{BENEFITS.map((b) => <li key={b}>{b}</li>)}</ul>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {([['pro_year', 'Theo năm', 2490000, 'Tiết kiệm nhất'], ['pro_month', 'Theo tháng', 249000, '']] as const).map(([id, label, price, tag]) => (
              <button key={id} onClick={() => setPlan(id)} style={{ padding: 12, borderRadius: 14, border: plan === id ? '2px solid #e0533b' : '1px solid #3a3129', background: 'transparent', color: 'var(--paper)', textAlign: 'left', cursor: 'pointer' }}>
                <div style={{ fontSize: 12, color: 'var(--gold)', fontWeight: 600, minHeight: 16 }}>{tag}</div>
                <div style={{ fontWeight: 600 }}>{label}</div><div style={{ fontSize: 13, color: '#cbbfaf' }}>{formatVnd(price)}</div>
              </button>
            ))}
          </div>
          <button className="btn btn-primary btn-lg btn-block" disabled={busy} onClick={async () => {
            setBusy(true); setMsg('');
            try { const r = await startCheckout({ kind: 'pro', product: plan }); if (r.pending) setMsg(r.message ?? ''); } catch (e) { setMsg(e instanceof Error ? e.message : 'Lỗi'); }
            setBusy(false);
          }}>Thanh toán qua QR ngân hàng, ví, thẻ</button>
          <div style={{ fontSize: 12, color: '#a59888' }}>Trên iPhone và Android, mua trong app qua App Store hoặc Google Play. Cùng một tài khoản dùng được ở mọi nơi.</div>
          {msg && <div className="chip chip-warn">{msg}</div>}
        </div>
      </div>
    </Shell>
  );
}
