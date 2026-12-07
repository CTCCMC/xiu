'use client';
import { useEffect, useState } from 'react';
import { MiniBuilder } from '@/components/MiniBuilder';
import { formatMillions, formatVnd } from '@xiu/core';
import { PageHeader } from '@/components/PageHeader';
import { Shell } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { RollingNumber } from '@/components/motion';

interface Cls { id: string; slug: string; title: string; price_vnd: number; price_iap_vnd: number | null; status: string; description: string | null; cover_glyph: string }
interface Lesson { id: string; position: number; title: string; is_trial: boolean; video_url: string | null; status: string; transcript: string | null; cards: { front: string; pinyin?: string; back: string }[] }
interface Rev { month: string; channel: string; students: number; gross_vnd: number; channel_fees_vnd: number; platform_fee_vnd: number; creator_vnd: number }

const STATUS: Record<string, string> = { draft: 'Nháp', review: 'Chờ duyệt', live: 'Đang bán', paused: 'Tạm dừng' };

export default function StudioPage() {
  const { session, profile } = useAuth();
  const uid = session?.user.id;
  const [classes, setClasses] = useState<Cls[]>([]);
  const [sel, setSel] = useState<Cls | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [rev, setRev] = useState<Rev[]>([]);
  const [app, setApp] = useState<{ status: string } | null>(null);
  const [msg, setMsg] = useState('');

  async function load() {
    if (!uid) return;
    const sb = supabase();
    const { data } = await sb.from('classes').select('*').eq('creator_id', uid).order('created_at');
    setClasses((data ?? []) as Cls[]);
    const { data: r } = await sb.from('creator_revenue').select('*').eq('creator_id', uid).order('month', { ascending: false });
    setRev((r ?? []) as Rev[]);
    const { data: a } = await sb.from('creator_applications').select('status').eq('user_id', uid).maybeSingle();
    setApp(a);
  }
  useEffect(() => { load(); }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!sel) return;
    supabase().from('class_lessons').select('*').eq('class_id', sel.id).order('position').then(({ data }) => setLessons((data ?? []) as Lesson[]));
  }, [sel]);

  if (!profile) return <Shell><p className="muted">Đang tải...</p></Shell>;

  if (!profile.creator_verified) {
    return (
      <Shell>
        <div className="page page-narrow">
        <PageHeader title="Xưởng sáng tạo" sub="Ai cũng đăng câu nhớ, ảnh, link được. Để mở lớp có phí và đăng Bài mini, bạn cần xác minh người dạy." />
        <form className="box col" style={{ padding: 22 }} onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const { error } = await supabase().from('creator_applications').upsert({ user_id: uid, proof: String(f.get('proof')), links: String(f.get('links')), status: 'pending' });
          setMsg(error ? error.message : 'Đã gửi. Xiu sẽ xem trong 2 đến 3 ngày.');
          load();
        }}>
          <h2 className="section-title">Hồ sơ người dạy</h2>
          {app ? <span className="chip chip-warn">Hồ sơ: {app.status === 'pending' ? 'đang chờ duyệt' : app.status === 'rejected' ? 'chưa đạt, có thể gửi lại' : 'đã duyệt'}</span> : null}
          <label className="col" style={{ gap: 4, fontSize: 13 }}>Chứng chỉ hoặc kinh nghiệm dạy (HSK, nơi dạy, số năm)<textarea className="input" name="proof" rows={4} required /></label>
          <label className="col" style={{ gap: 4, fontSize: 13 }}>Kênh của bạn (TikTok, YouTube, Facebook)<input className="input" name="links" /></label>
          <button className="btn btn-primary">Gửi hồ sơ</button>
          {msg && <span className="muted">{msg}</span>}
        </form>
        </div>
      </Shell>
    );
  }

  const monthRev = rev.filter((r) => r.month?.slice(0, 7) === new Date().toISOString().slice(0, 7));
  const sum = (k: keyof Rev) => monthRev.reduce((s, r) => s + Number(r[k] ?? 0), 0);

  return (
    <Shell>
      <div className="page page-wide">
        <PageHeader title="Xưởng sáng tạo" sub="Lớp có phí, bài mini, doanh thu." actions={
          <button className="btn btn-primary" onClick={async () => {
            const slug = `lop-${Date.now().toString(36)}`;
            const { data, error } = await supabase().from('classes').insert({ creator_id: uid, slug, title: 'Lớp mới', price_vnd: 299000, price_iap_vnd: 349000 }).select().single();
            if (error) setMsg(error.message); else { await load(); setSel(data as Cls); }
          }}>+ Tạo lớp mới</button>} />
        <MiniBuilder uid={uid!} />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          <Kpi label="Bạn nhận tháng này" value={formatMillions(sum('creator_vnd'))} />
          <Kpi label="Học viên mới" value={String(sum('students'))} />
          <Kpi label="Doanh thu" value={formatMillions(sum('gross_vnd'))} />
          <Kpi label="Lớp đang bán" value={String(classes.filter((c) => c.status === 'live').length)} />
        </div>

        <section className="box" style={{ padding: 18 }}>
          <h2 className="section-title" style={{ marginBottom: 10 }}>Doanh thu theo kênh</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ color: 'var(--ink-3)', textAlign: 'right' }}><th style={{ textAlign: 'left' }}>Tháng · kênh</th><th>Học viên</th><th>Thu</th><th>Phí kênh</th><th>Xiu 30%</th><th>Bạn nhận</th></tr></thead>
            <tbody>
              {rev.length === 0 && <tr><td colSpan={6} className="muted" style={{ padding: 8 }}>Chưa có đơn nào.</td></tr>}
              {rev.map((r, i) => (
                <tr key={i} style={{ textAlign: 'right', borderTop: '1px solid var(--paper-2)' }}>
                  <td style={{ textAlign: 'left', padding: '8px 0' }}>{r.month?.slice(0, 7)} · {r.channel === 'web' ? 'Web' : 'Trong app'}</td>
                  <td>{r.students}</td><td>{formatMillions(r.gross_vnd)}</td><td>-{formatMillions(r.channel_fees_vnd)}</td><td>-{formatMillions(r.platform_fee_vnd)}</td><td><b>{formatMillions(r.creator_vnd)}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Trước thuế Xiu khấu trừ thay theo Nghị định 117/2025. Trả tiền hằng tháng sau 14 ngày hoàn tiền.</div>
        </section>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 300px) 1fr', gap: 18 }}>
          <div className="col">
            {classes.map((c) => (
              <button key={c.id} onClick={() => setSel(c)} className="box" style={{ padding: 14, textAlign: 'left', border: 0, cursor: 'pointer', outline: sel?.id === c.id ? '2px solid var(--seal)' : 'none' }}>
                <b>{c.title}</b><div className="muted" style={{ fontSize: 12 }}>{STATUS[c.status]} · {formatVnd(c.price_vnd)}</div>
              </button>
            ))}
          </div>
          {sel && <ClassEditor key={sel.id} cls={sel} lessons={lessons} uid={uid!} reload={async () => { await load(); const { data } = await supabase().from('class_lessons').select('*').eq('class_id', sel.id).order('position'); setLessons((data ?? []) as Lesson[]); }} />}
        </div>
        {msg && <span className="chip chip-warn">{msg}</span>}
      </div>
    </Shell>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return <div className="box" style={{ padding: '14px 16px' }}><div className="muted" style={{ fontSize: 13 }}>{label}</div><div style={{ fontSize: 24, fontWeight: 700 }}><RollingNumber value={value} /></div></div>;
}

function ClassEditor({ cls, lessons, uid, reload }: { cls: Cls; lessons: Lesson[]; uid: string; reload: () => Promise<void> }) {
  const [c, setC] = useState(cls);
  const [msg, setMsg] = useState('');
  const [uploading, setUploading] = useState(false);
  const link = typeof window !== 'undefined' ? `${window.location.origin}/lop/${c.slug}?ref=${uid.slice(0, 8)}` : '';

  async function save(extra: Partial<Cls> = {}) {
    const { error } = await supabase().from('classes').update({ title: c.title, slug: c.slug, description: c.description, price_vnd: c.price_vnd, price_iap_vnd: c.price_iap_vnd, cover_glyph: c.cover_glyph, ...extra }).eq('id', c.id);
    setMsg(error ? error.message : 'Đã lưu');
    await reload();
  }

  async function addLesson(file: File | null) {
    setUploading(true);
    let video_url: string | null = null;
    if (file) {
      const path = `${uid}/${c.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, '')}`;
      const up = await supabase().storage.from('class-media').upload(path, file, { contentType: file.type });
      if (up.error) { setMsg(up.error.message); setUploading(false); return; }
      video_url = path;
    }
    const position = (lessons.at(-1)?.position ?? 0) + 1;
    const { error } = await supabase().from('class_lessons').insert({ class_id: c.id, position, title: `Bài ${position}`, video_url, is_trial: position <= 2 });
    setMsg(error ? error.message : 'Đã thêm bài');
    setUploading(false);
    await reload();
  }

  return (
    <section className="box col" style={{ padding: 18 }}>
      <div className="row" style={{ flexWrap: 'wrap' }}><b className="grow">{STATUS[c.status]}</b>
        {c.status === 'draft' && <button className="btn btn-dark" onClick={() => save({ status: 'review' })}>Gửi duyệt</button>}
        {c.status === 'live' && <button className="btn btn-soft" onClick={() => { navigator.clipboard?.writeText(link); setMsg('Đã chép link bán lớp'); }}>Chép link bán lớp</button>}
        {c.status === 'live' && <a className="btn btn-primary" href={`/cau-nho/viet?lop=${c.id}`}>Quảng bá lên feed</a>}
      </div>
      <label className="col" style={{ gap: 4, fontSize: 13 }}>Tên lớp<input className="input" value={c.title} onChange={(e) => setC({ ...c, title: e.target.value })} /></label>
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <label className="col grow" style={{ gap: 4, fontSize: 13 }}>Đường dẫn<input className="input" value={c.slug} onChange={(e) => setC({ ...c, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} /></label>
        <label className="col" style={{ gap: 4, fontSize: 13, width: 90 }}>Chữ bìa<input className="input han" value={c.cover_glyph} maxLength={2} onChange={(e) => setC({ ...c, cover_glyph: e.target.value })} /></label>
      </div>
      <div className="row">
        <label className="col grow" style={{ gap: 4, fontSize: 13 }}>Giá web (đ)<input className="input" type="number" step={1000} value={c.price_vnd} onChange={(e) => setC({ ...c, price_vnd: Number(e.target.value) })} /></label>
        <label className="col grow" style={{ gap: 4, fontSize: 13 }}>Giá trong app (đ)<input className="input" type="number" step={1000} value={c.price_iap_vnd ?? ''} onChange={(e) => setC({ ...c, price_iap_vnd: Number(e.target.value) || null })} /></label>
      </div>
      <label className="col" style={{ gap: 4, fontSize: 13 }}>Mô tả<textarea className="input" rows={3} value={c.description ?? ''} onChange={(e) => setC({ ...c, description: e.target.value })} /></label>
      <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} onClick={() => save()}>Lưu</button>

      {c.status === 'live' && <p className="muted" style={{ fontSize: 12, margin: 0 }}>Bài quảng bá (video ngắn, ảnh, giọng đọc) hiện trong feed kèm nút Xem lớp. Feed xếp hạng theo độ hữu ích cho người học, nên video dạy thật sẽ được đẩy nhiều hơn quảng cáo thuần.</p>}
      <h3 style={{ margin: '8px 0 0', fontSize: 15 }}>Bài học</h3>
      {lessons.map((l) => <LessonRow key={l.id} l={l} reload={reload} />)}
      <label className="col" style={{ alignItems: 'center', justifyContent: 'center', height: 84, borderRadius: 14, border: '2px dashed #c9bca8', cursor: 'pointer', gap: 2 }}>
        <b style={{ fontSize: 14 }}>{uploading ? 'Đang tải lên...' : 'Chọn video bài mới'}</b>
        <span className="muted" style={{ fontSize: 12 }}>MP4 hoặc MOV, tối đa 2 GB. 2 bài đầu là học thử.</span>
        <input type="file" accept="video/mp4,video/quicktime" style={{ display: 'none' }} onChange={(e) => addLesson(e.target.files?.[0] ?? null)} />
      </label>
      {msg && <span className="muted" style={{ fontSize: 13 }}>{msg}</span>}
    </section>
  );
}

function LessonRow({ l, reload }: { l: Lesson; reload: () => Promise<void> }) {
  const [t, setT] = useState(l.title);
  const [tr, setTr] = useState(l.transcript ?? '');
  const [cards, setCards] = useState(l.cards.map((c) => [c.front, c.pinyin ?? '', c.back].join(' | ')).join('\n'));
  const [open, setOpen] = useState(false);
  return (
    <div style={{ padding: 12, borderRadius: 12, background: 'var(--paper)' }}>
      <div className="row"><b style={{ width: 28 }}>{l.position}</b><input className="input grow" value={t} onChange={(e) => setT(e.target.value)} />
        <span className={'chip ' + (l.is_trial ? 'chip-teal' : '')}>{l.is_trial ? 'Học thử' : 'Trả phí'}</span>
        <button className="btn btn-soft btn-sm" onClick={() => setOpen(!open)}>{open ? 'Thu gọn' : 'Sửa'}</button></div>
      {open && (
        <div className="col" style={{ marginTop: 10 }}>
          <label className="col" style={{ gap: 4, fontSize: 12 }}>Phụ đề, lời thoại<textarea className="input" rows={4} value={tr} onChange={(e) => setTr(e.target.value)} /></label>
          <label className="col" style={{ gap: 4, fontSize: 12 }}>Thẻ ôn, mỗi dòng: chữ | pinyin | nghĩa<textarea className="input" rows={4} value={cards} onChange={(e) => setCards(e.target.value)} placeholder="这个多少钱 | zhège duōshao qián | cái này bao nhiêu tiền" /></label>
          <div className="row">
            <button className="btn btn-primary" onClick={async () => {
              const parsed = cards.split('\n').map((x) => x.split('|').map((s) => s.trim())).filter((x) => x[0]).map(([front, pinyin, back]) => ({ front, pinyin, back: back ?? '' }));
              await supabase().from('class_lessons').update({ title: t, transcript: tr, cards: parsed }).eq('id', l.id);
              await reload();
            }}>Lưu bài</button>
            <button className="btn btn-soft" onClick={async () => { await supabase().from('class_lessons').update({ is_trial: !l.is_trial }).eq('id', l.id); await reload(); }}>{l.is_trial ? 'Đặt trả phí' : 'Đặt học thử'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
