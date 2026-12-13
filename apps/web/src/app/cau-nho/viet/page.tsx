'use client';
import Link from 'next/link';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { Character, PostKind } from '@xiu/core';
import { checkLucBat, isLucBat, mainMeaning } from '@xiu/core';
import { PageHeader } from '@/components/PageHeader';
import { Shell } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { charMap, requestModeration, uploadMedia } from '@/lib/data';
import { supabase } from '@/lib/supabase';
import { hanziIn, requestMediaAI } from '@/lib/more';
import { curveOf } from '@/lib/tone';

const KINDS: { id: PostKind; label: string }[] = [
  { id: 'poem', label: 'Thơ' },
  { id: 'text', label: 'Đoạn văn' },
  { id: 'photo', label: 'Ảnh' },
  { id: 'video', label: 'Video' },
  { id: 'voice', label: 'Giọng đọc' },
  { id: 'link', label: 'Link' },
];

function VoiceRecorder({ onDone }: { onDone: (b: Blob) => void }) {
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [secs, setSecs] = useState(0);
  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const r = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    r.ondataavailable = (e) => chunks.push(e.data);
    r.onstop = () => { stream.getTracks().forEach((t) => t.stop()); onDone(new Blob(chunks, { type: r.mimeType || 'audio/webm' })); };
    r.start();
    setRec(r); setSecs(0);
    const t = setInterval(() => setSecs((s) => { if (s >= 59) { r.stop(); clearInterval(t); setRec(null); } return s + 1; }), 1000);
    r.addEventListener('stop', () => clearInterval(t));
  }
  return rec
    ? <button type="button" className="btn btn-primary" onClick={() => { rec.stop(); setRec(null); }}>■ Dừng ({secs}s)</button>
    : <button type="button" className="btn btn-dark" onClick={start}>● Ghi âm (tối đa 60 giây)</button>;
}

function ComposeInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { session } = useAuth();
  const uid = session?.user.id;
  const [hanzi, setHanzi] = useState(params.get('chu') ?? '');
  const remix = params.get('remix');
  const classId = params.get('lop');
  const [ch, setCh] = useState<Character | null>(null);
  const [kind, setKind] = useState<PostKind>((params.get('kind') as PostKind) ?? 'poem');
  const [files, setFiles] = useState<File[]>([]);
  const [tagText, setTagText] = useState('');
  const [pin, setPin] = useState(params.get('ghim') === '1');
  const [place, setPlace] = useState('');
  const [city, setCity] = useState('');
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [geoMsg, setGeoMsg] = useState('');
  const [l1, setL1] = useState('');
  const [l2, setL2] = useState('');
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [file, setFile] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => { charMap().then((m) => setCh(m.get(hanzi) ?? null)); }, [hanzi]);

  const soundCues = useMemo(() => (ch?.scene ? [ch.scene.person, ch.scene.spot, ch.scene.place].filter(Boolean).map((x) => String(x).split(' (')[0]) : []), [ch]);
  const meaningCues = useMemo(() => (ch?.meaning ? ch.meaning.split(' / ').slice(0, 2).map((x) => x.replace(/\(.*?\)/g, '').trim()) : []), [ch]);
  const checks = checkLucBat(l1, l2, soundCues, meaningCues);

  const ready = kind === 'poem' ? (l1.trim() + l2.trim()).length > 0 : kind === 'text' ? text.trim().length > 0 : kind === 'photo' ? files.length > 0 && (!pin || !!geo) : ['video', 'voice'].includes(kind) ? !!file : /^https?:\/\//.test(url.trim());

  async function post() {
    if (!uid || !ready) return;
    setBusy(true);
    setErr('');
    try {
      const media: { url: string; caption?: string }[] = [];
      if (kind === 'photo') {
        for (const [i, f] of files.slice(0, 10).entries()) {
          if (f.size > 20 * 1024 * 1024) throw new Error('Mỗi ảnh tối đa 20 MB');
          const type = f.type || 'image/jpeg';
          media.push({ url: await uploadMedia(uid, f, type, type.split('/')[1] ?? 'jpg'), caption: i === 0 ? caption : undefined });
        }
      } else if (['video', 'voice'].includes(kind) && file) {
        if (file.size > 100 * 1024 * 1024) throw new Error('Tệp tối đa 100 MB');
        const type = file.type || (kind === 'voice' ? 'audio/webm' : 'video/mp4');
        const ext = type.split('/')[1]?.split(';')[0] ?? 'bin';
        const curve = kind === 'voice' ? await curveOf(file).catch(() => undefined) : undefined;
        media.push({ url: await uploadMedia(uid, file, type.split(';')[0], ext), caption, ...(curve?.length ? { curve } : {}) });
      }
      const tags = hanziIn(tagText + (kind === 'voice' || kind === 'video' || kind === 'photo' ? caption : ''));
      const row = {
        author_id: uid,
        hanzi: ch ? ch.hanzi : null,
        kind,
        lines: kind === 'poem' ? [l1.trim(), l2.trim()] : null,
        body: kind === 'text' ? text.trim() : kind === 'poem' ? null : caption || null,
        class_id: classId,
        url: kind === 'link' ? url.trim() : null,
        media,
        remix_of: remix,
        is_lucbat: kind === 'poem' && isLucBat(l1, l2),
        tags,
        ...(kind === 'photo' && pin && geo ? { lat: Math.round(geo.lat * 1e4) / 1e4, lng: Math.round(geo.lng * 1e4) / 1e4, place: place.trim() || null, city: city.trim() || null } : {}),
      };
      const { data, error } = await supabase().from('posts').insert(row).select('id').single();
      if (error) throw error;
      requestModeration(data.id);
      if (kind === 'photo' || kind === 'video') requestMediaAI(data.id);
      router.push(`/cau-nho/${data.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Không đăng được, thử lại sau.');
      setBusy(false);
    }
  }

  return (
    <Shell>
      <div className="page page-narrow">
        <PageHeader title={classId ? 'Quảng bá lớp học' : 'Đăng bài'} sub="Câu nhớ, ảnh, video, giọng đọc hay link: miễn giúp học tiếng Trung." />
        <div className="box row" style={{ padding: 14 }}>
          <input className="input han" style={{ width: 80, fontSize: 36, height: 64, textAlign: 'center' }} maxLength={2} value={hanzi} onChange={(e) => setHanzi(e.target.value.trim())} aria-label="Chữ" placeholder="字" />
          {ch ? (
            <div className="col" style={{ gap: 6 }}>
              <div><b>{ch.pinyin}</b> · {ch.hanviet} · {mainMeaning(ch)}</div>
              <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
                {soundCues.map((s) => <span key={s} className="chip chip-seal">{s}</span>)}
                {ch.components.map((c) => <span key={c.glyph} className="chip">{c.glyph} {c.name}</span>)}
              </div>
            </div>
          ) : <span className="muted">Nhập một chữ HSK để có gợi ý âm và bộ phận.</span>}
        </div>
        {classId && <span className="chip chip-teal">Bài quảng bá lớp học của bạn</span>}
        <div className="seg" role="tablist" style={{ alignSelf: 'flex-start' }}>
          {KINDS.map((k) => <button key={k.id} role="tab" aria-selected={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</button>)}
        </div>
        {kind === 'poem' && (
          <>
            <label className="col" style={{ gap: 6, fontSize: 12, color: 'var(--ink-3)' }}>Câu 6 chữ: người, thanh, nơi
              <input className="input poem" style={{ fontSize: 20 }} value={l1} onChange={(e) => setL1(e.target.value)} /></label>
            <label className="col" style={{ gap: 6, fontSize: 12, color: 'var(--ink-3)' }}>Câu 8 chữ: bộ phận và nghĩa
              <input className="input poem" style={{ fontSize: 20 }} value={l2} onChange={(e) => setL2(e.target.value)} /></label>
            <section className="box col" style={{ padding: 14, gap: 6 }}>
              <div style={{ fontSize: 13, fontWeight: 700 }}>Gợi ý lục bát <span className="muted" style={{ fontWeight: 500 }}>· không bắt buộc, đạt đủ được huy hiệu &ldquo;Chuẩn lục bát&rdquo;</span></div>
              {checks.map((c) => <div key={c.key} className="row" style={{ fontSize: 13, color: c.ok ? 'var(--ink)' : 'var(--ink-3)', gap: 8 }}><span className="chip" style={{ background: c.ok ? 'var(--teal)' : '#c9bca8', color: '#fff', padding: '1px 6px' }}>{c.ok ? '✓' : '·'}</span>{c.label}</div>)}
            </section>
          </>
        )}
        {kind === 'text' && (
          <label className="col" style={{ gap: 6, fontSize: 12, color: 'var(--ink-3)' }}>Viết tự do: chuyện, câu đùa, mẹo, so sánh
            <textarea className="input" rows={6} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
            <span>{text.length} / 500</span></label>
        )}
        {kind === 'photo' && (
          <>
            <label className="btn btn-dark" style={{ alignSelf: 'flex-start' }}>{files.length ? `Đã chọn ${files.length} ảnh · chọn lại` : 'Chọn ảnh'}
              <input type="file" accept="image/*" multiple hidden onChange={(e) => setFiles([...(e.target.files ?? [])].slice(0, 10))} /></label>
            {files.length > 0 && (
              <div className="row" style={{ gap: 6, overflowX: 'auto' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {files.map((f) => <img key={f.name + f.size} src={URL.createObjectURL(f)} alt="" style={{ width: 88, height: 88, objectFit: 'cover', borderRadius: 10 }} />)}
              </div>
            )}
            <span className="muted" style={{ fontSize: 12 }}>Tối đa 10 ảnh: biển hiệu, thực đơn, ghi chú tay.</span>
            <input className="input" placeholder="Chú thích: ảnh tự vẽ, ghi chú tay, biển hiệu thật..." value={caption} onChange={(e) => setCaption(e.target.value)} />
            <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} /> Ghim lên Bản đồ chữ</label>
            {pin && (
              <div className="box col" style={{ padding: 12, gap: 8 }}>
                <div className="row" style={{ gap: 8 }}>
                  <button type="button" className="btn btn-dark" onClick={() => {
                    setGeoMsg('Đang lấy vị trí...');
                    navigator.geolocation?.getCurrentPosition((g) => { setGeo({ lat: g.coords.latitude, lng: g.coords.longitude }); setGeoMsg(''); }, () => setGeoMsg('Không lấy được vị trí. Hãy cho phép trình duyệt truy cập vị trí.'));
                  }}>Dùng vị trí hiện tại</button>
                  {geo && <span className="chip chip-teal">Đã có vị trí</span>}
                </div>
                {geoMsg && <span className="muted">{geoMsg}</span>}
                <input className="input" placeholder="Tên chỗ, ví dụ Chùa Bà Thiên Hậu" maxLength={80} value={place} onChange={(e) => setPlace(e.target.value)} />
                <input className="input" placeholder="Thành phố" maxLength={40} value={city} onChange={(e) => setCity(e.target.value)} />
                <span className="muted" style={{ fontSize: 12 }}>Vị trí được làm tròn khoảng 10 mét. Chỉ ghim biển hiệu và nơi công cộng, không ghim nhà riêng.</span>
              </div>
            )}
          </>
        )}
        {kind === 'video' && (
          <>
            <label className="btn btn-dark" style={{ alignSelf: 'flex-start' }}>{file ? 'Chọn video khác' : 'Chọn video'}
              <input type="file" accept="video/mp4,video/quicktime,video/webm" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
            {file && kind === 'video' && <video src={URL.createObjectURL(file)} controls style={{ maxWidth: '100%', borderRadius: 12 }} />}
            <input className="input" placeholder="Chú thích video: bạn dạy hay kể gì?" value={caption} onChange={(e) => setCaption(e.target.value)} />
            <span className="muted" style={{ fontSize: 12 }}>Video dọc, tối đa 90 giây và 100 MB.</span>
          </>
        )}
        {kind === 'voice' && (
          <>
            <div className="actions"><VoiceRecorder onDone={setFile} /><label className="btn btn-soft">Tải tệp ghi âm<input type="file" accept="audio/*" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label></div>
            {file && <audio src={URL.createObjectURL(file)} controls />}
            <input className="input" placeholder="Bạn đọc câu gì? Ví dụ: 你好吗 nǐ hǎo ma" value={caption} onChange={(e) => setCaption(e.target.value)} />
          </>
        )}
        {kind === 'link' && (
          <>
            <input className="input" placeholder="https://... (TikTok, YouTube, bài hát, bài viết)" value={url} onChange={(e) => setUrl(e.target.value)} />
            <input className="input" placeholder="Vì sao link này giúp nhớ?" value={caption} onChange={(e) => setCaption(e.target.value)} />
          </>
        )}
        {['photo', 'video', 'voice', 'text'].includes(kind) && (
          <label className="col" style={{ gap: 6, fontSize: 12, color: 'var(--ink-3)' }}>Chữ trong bài (người xem bấm để tra, hoặc bấm Ôn để thêm vào lịch ôn)
            <input className="input han" style={{ fontSize: 20 }} placeholder="Ví dụ: 饭店 欢迎" value={tagText} onChange={(e) => setTagText(e.target.value)} />
            <span>Chữ Hán trong chú thích được gắn tự động. Đã có: {hanziIn(tagText + caption).join(' ') || 'chưa có'}</span>
          </label>
        )}
        {err && <div className="chip chip-seal">{err}</div>}
        <button className="btn btn-primary btn-lg btn-block" style={{ position: 'sticky', bottom: 16, zIndex: 2, boxShadow: '0 8px 20px rgba(184,50,31,.25)' }} disabled={!ready || busy} onClick={post}>{busy ? 'Đang đăng...' : 'Đăng'}</button>
        <p className="muted" style={{ fontSize: 12, lineHeight: 1.5 }}>Thơ, đoạn văn, ảnh hay link đều được thích, bình luận và tính điểm Sáng tác (+1 mỗi lượt thích, +3 khi có người dùng câu của bạn). Câu được thích nhiều nhất tuần được xem xét làm câu mặc định (+50). <Link href="/quy-dinh">Quy định cộng đồng</Link></p>
      </div>
    </Shell>
  );
}

export default function ComposePage() {
  return <Suspense fallback={null}><ComposeInner /></Suspense>;
}
