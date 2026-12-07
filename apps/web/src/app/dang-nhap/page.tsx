'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { Seal } from '@/components/Shell';

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get('next') || '/';
  const invite = params.get('moi');
  const { session } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (invite) localStorage.setItem('xiu_invite', invite);
  }, [invite]);

  useEffect(() => {
    if (!session) return;
    const inv = localStorage.getItem('xiu_invite');
    (async () => {
      if (inv) {
        await supabase().rpc('redeem_invite', { p_code: inv });
        localStorage.removeItem('xiu_invite');
      }
      router.replace(next);
    })();
  }, [session, next, router]);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    const { error } = await supabase().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}${next}`, shouldCreateUser: true },
    });
    setBusy(false);
    if (error) setMsg(error.message);
    else { setStep('code'); setMsg('Đã gửi mã 6 số và link đăng nhập tới email của bạn.'); }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase().auth.verifyOtp({ email, token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) setMsg('Mã chưa đúng hoặc đã hết hạn. Thử gửi lại.');
  }

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <div className="box col" style={{ width: 'min(420px, 100%)', padding: 28, gap: 16 }}>
        <div className="row"><Seal ch="秀" size={44} /><div><div style={{ fontSize: 24, fontWeight: 700 }}>Xiu</div><div className="muted" style={{ fontSize: 14 }}>Tiếng Trung, kiểu người Việt.</div></div></div>
        {step === 'password' ? (
          <form className="col" onSubmit={async (e) => {
            e.preventDefault(); setBusy(true);
            const { error } = await supabase().auth.signInWithPassword({ email, password });
            setBusy(false); if (error) setMsg('Email hoặc mật khẩu chưa đúng.');
          }}>
            <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ban@email.com" autoComplete="email" />
            <input className="input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mật khẩu" autoComplete="current-password" />
            <button className="btn btn-primary" disabled={busy}>Đăng nhập</button>
            <button type="button" className="btn btn-soft" onClick={() => setStep('email')}>Dùng mã qua email</button>
          </form>
        ) : step === 'email' ? (
          <form onSubmit={sendCode} className="col">
            <label className="col" style={{ gap: 6, fontSize: 14, fontWeight: 600 }}>Email
              <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ban@email.com" autoComplete="email" />
            </label>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Đang gửi...' : 'Nhận mã đăng nhập'}</button>
            <button type="button" className="btn btn-soft" onClick={() => setStep('password')}>Đăng nhập bằng mật khẩu</button>
          </form>
        ) : (
          <form onSubmit={verify} className="col">
            <label className="col" style={{ gap: 6, fontSize: 14, fontWeight: 600 }}>Mã 6 số trong email
              <input className="input" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" autoComplete="one-time-code" style={{ letterSpacing: '.3em', fontSize: 20, textAlign: 'center' }} />
            </label>
            <button className="btn btn-primary" disabled={busy || code.trim().length < 6}>Đăng nhập</button>
            <button type="button" className="btn btn-soft" onClick={() => setStep('email')}>Đổi email</button>
          </form>
        )}
        {msg && <div style={{ fontSize: 13, color: 'var(--ink-2)' }}>{msg}</div>}
        {invite && <div className="chip chip-teal">Mã mời {invite}: bạn nhận 14 ngày Pro sau khi học ngày đầu</div>}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense fallback={null}><LoginInner /></Suspense>;
}
