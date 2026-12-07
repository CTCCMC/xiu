'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import { Shell } from '@/components/Shell';
import { useAuth } from '@/lib/auth';

export default function PaymentResult() {
  const { ketqua } = useParams<{ ketqua: string }>();
  const { refresh } = useAuth();
  const ok = ketqua === 'xong';
  useEffect(() => { const t = setTimeout(refresh, 2500); return () => clearTimeout(t); }, [refresh]);
  return (
    <Shell>
      <div className="box col" style={{ padding: 32, maxWidth: 480, margin: '40px auto 0', alignItems: 'center', textAlign: 'center', gap: 12 }}>
        <span className="seal stamp" style={{ width: 80, height: 80, fontSize: 38 }}>{ok ? '好' : '停'}</span>
        <h1 style={{ margin: 0 }}>{ok ? 'Thanh toán thành công' : 'Đã huỷ thanh toán'}</h1>
        <p className="muted">{ok ? 'Lớp học hoặc Pro sẽ mở trong vài giây, trên cả app và web.' : 'Bạn chưa bị trừ tiền.'}</p>
        <Link className="btn btn-primary btn-lg" href="/">Về trang Học</Link>
      </div>
    </Shell>
  );
}
