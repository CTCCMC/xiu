'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatVnd, HUE, transferChip } from '@xiu/core';
import { PageReveal, Ring, TravelBar, reducedMotion } from '@/components/motion';
import { SiteFooter, SiteHeader } from '@/components/Site';
import { COMPANY } from '@/lib/company';

/**
 * The four kinds of Hán Việt help, each shown on a real word. The hero card turns through them, so a
 * visitor sees in ten seconds what Xiu does that a Chinese course for everyone does not.
 */
const WORDS = [
  { han: '学生', py: 'xuésheng', hv: 'học sinh', mean: 'học sinh', code: 'Giống', note: 'Đọc âm Hán Việt là hiểu.' },
  { han: '工作', py: 'gōngzuò', hv: 'công tác', mean: 'công việc, làm việc', code: 'Gần giống', note: 'Gần nghĩa, nhưng không phải đi công tác.' },
  { han: '爱人', py: 'àirén', hv: 'ái nhân', mean: 'vợ hoặc chồng', code: 'Bẫy', note: 'Không phải người yêu như ta tưởng.' },
  { han: '手机', py: 'shǒujī', hv: 'thủ cơ', mean: 'điện thoại di động', code: 'Không gợi ý', note: 'Âm Hán Việt không giúp, học như từ mới.' },
] as const;

const CHIP: Record<string, string> = { teal: 'chip chip-teal', warn: 'chip chip-warn', seal: 'chip chip-seal', plain: 'chip' };

const STEPS = [
  { g: '好', t: 'Tách chữ thành bộ phận', d: 'Mỗi chữ là vài mảnh quen. 好 là 女 (nữ) đứng cạnh 子 (tử): người mẹ bên con, nghĩa là tốt.' },
  { g: '音', t: 'Nhớ âm bằng một cảnh', d: 'Phụ âm đầu là một người, thanh điệu là chỗ người đó đứng, vần là một nơi chốn. Đọc lại cảnh là nhớ ra âm.' },
  { g: '诗', t: 'Gắn nghĩa bằng câu nhớ', d: 'Câu lục bát có sẵn cho từng chữ, hoặc tự viết câu của mình, kèm ảnh và chia sẻ cho bạn học.' },
  { g: '温', t: 'Ôn đúng lúc sắp quên', d: 'Xiu tính ngày bạn sắp quên từng chữ và đưa lại đúng hôm đó. Ôn ít mà nhớ lâu.' },
] as const;

const TOGETHER = [
  { g: '滑', t: 'Lướt', d: 'Học bằng thẻ dọc như lướt video: chữ, câu nhớ, câu đọc ngắn, câu đố.' },
  { g: '火', t: 'Chuỗi cùng bạn', d: 'Giữ chuỗi ngày học một mình hoặc cùng nhóm bạn, nhắc nhau học mỗi ngày.' },
  { g: '榜', t: 'Bảng vàng', d: 'Đua điểm theo tuần với bạn bè. Lên cấp HSK là lên danh hiệu, từ Khóa sinh đến Trạng nguyên.' },
  { g: '班', t: 'Lớp học', d: 'Người dạy mở lớp ngay trong Xiu. Học viên Pro được giảm 20% mọi lớp.' },
] as const;

const FREE = ['Trọn bộ HSK 1', '5 chữ mới mỗi ngày', 'Ôn tập, Lướt, Bảng vàng', 'Chuỗi ngày học cùng bạn bè', 'Viết và chia sẻ câu nhớ'];
const PRO = ['Không quảng cáo', 'HSK 2 đến 9', 'Chữ mới không giới hạn mỗi ngày', 'Đọc ngắn và Nghe không giới hạn', 'Chấm thanh điệu khi đọc câu', 'Thi thử HSK 3.0', 'Giảm 20% mọi lớp học', '2 lượt đóng băng chuỗi mỗi tuần'];

const FAQ = [
  { q: 'Xiu có miễn phí không?', a: 'Có. Trọn bộ HSK 1, ôn tập, Lướt và chuỗi ngày học đều miễn phí. Xiu Pro mở HSK 2 đến 9 và bỏ giới hạn mỗi ngày.' },
  { q: 'Chưa biết gì về tiếng Trung có học được không?', a: 'Được. Xiu bắt đầu từ HSK 1 với pinyin, thanh điệu và những chữ đơn giản nhất, rồi đi dần lên HSK 9.' },
  { q: 'Hán Việt giúp gì khi học tiếng Trung?', a: 'Rất nhiều từ tiếng Việt có gốc Hán, nên nhiều từ tiếng Trung bạn đã gần như biết nghĩa. Xiu chỉ ra từ nào đoán được ngay, từ nào gần nghĩa, từ nào là bẫy và từ nào phải học như từ mới. Pinyin và nghĩa hiện đại luôn đứng trước, Hán Việt chỉ là cây cầu.' },
  { q: 'Học trên điện thoại được không?', a: 'Được. Xiu chạy trên trình duyệt điện thoại ngay hôm nay. App iPhone và Android đang hoàn thiện và dùng chung một tài khoản.' },
  { q: 'Mua Pro trên web có tự gia hạn không?', a: 'Không. Trên web bạn trả trước 30 hoặc 365 ngày qua QR ngân hàng, ví hoặc thẻ, hết hạn thì tự dừng. Mua trong app thì gia hạn theo App Store hoặc Google Play và huỷ trong phần cài đặt của cửa hàng.' },
  { q: 'Tôi cần hỗ trợ thì liên hệ ở đâu?', a: `Gửi email tới ${COMPANY.email}. Chúng tôi trả lời qua email.` },
] as const;

export function Landing() {
  return (
    <div className="site lp">
      <SiteHeader />
      <PageReveal root=".lp" />
      <Hero />
      <Bridge />
      <Method />
      <Together />
      <Path />
      <Pricing />
      <Faq />
      <section className="lp-cta">
        <span className="seal" style={{ width: 64, height: 64, fontSize: 28 }} aria-hidden>秀</span>
        <h2>Mỗi ngày vài chữ. Một năm đọc được cả trang.</h2>
        <Link className="btn btn-primary btn-lg" href="/dang-nhap">Bắt đầu miễn phí</Link>
        <span className="muted" style={{ fontSize: 13 }}>Đăng nhập bằng email, không cần mật khẩu.</span>
      </section>
      <SiteFooter />
    </div>
  );
}

function Hero() {
  return (
    <section className="lp-hero">
      <div className="col lp-hero-text">
        <span className="chip chip-seal" style={{ alignSelf: 'flex-start' }}>HSK 1 đến 9 · HSK 3.0</span>
        <h1>Học tiếng Trung,<br />bắt đầu từ chữ bạn đã biết.</h1>
        <p className="poem lp-tag">Tiếng Trung, kiểu người Việt.</p>
        <p className="lp-lead">
          Hơn một nửa từ tiếng Việt có gốc Hán. Xiu dùng điều đó làm cây cầu: tách chữ thành bộ phận, nhớ âm bằng một cảnh, gắn nghĩa bằng câu nhớ và ôn đúng lúc bạn sắp quên.
        </p>
        <div className="actions">
          <Link className="btn btn-primary btn-lg" href="/dang-nhap">Bắt đầu miễn phí</Link>
          <a className="btn btn-soft btn-lg" href="#cach-hoc">Xem cách học</a>
        </div>
        <span className="muted" style={{ fontSize: 13 }}>Miễn phí trọn bộ HSK 1. Không cần thẻ.</span>
      </div>
      <WordCard />
    </section>
  );
}

/** Turns through the four kinds of Hán Việt help on real words; a dot picks one, and picking stops the turning. */
function WordCard() {
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held || reducedMotion()) return;
    const t = setInterval(() => setI((n) => (n + 1) % WORDS.length), 3600);
    return () => clearInterval(t);
  }, [held]);
  const w = WORDS[i];
  const chip = transferChip(w.code);
  return (
    <div className="lp-card box" aria-live="polite">
      <div key={i} className="lp-swap col" style={{ gap: 14, alignItems: 'center', textAlign: 'center' }}>
        <div className="han lp-han">{w.han}</div>
        <div className="lp-py">{w.py}</div>
        <div className="lp-rows">
          <div><span className="muted">Hán Việt</span><b>{w.hv}</b></div>
          <div><span className="muted">Nghĩa</span><b>{w.mean}</b></div>
        </div>
        {chip && <span className={`${CHIP[chip.tone]} chip-lg`} title={chip.tip}>{chip.label}</span>}
        <span className="muted" style={{ fontSize: 14 }}>{w.note}</span>
      </div>
      <div className="lp-dots" role="tablist" aria-label="Ví dụ">
        {WORDS.map((x, n) => (
          <button key={x.han} role="tab" aria-selected={n === i} aria-label={x.han} className={n === i ? 'on' : ''} onClick={() => { setI(n); setHeld(true); }} />
        ))}
      </div>
    </div>
  );
}

function Bridge() {
  return (
    <section className="lp-sec" id="hanviet">
      <div className="lp-head">
        <span className="lp-kicker">Cây cầu Hán Việt</span>
        <h2>Bốn loại từ, bốn cách học</h2>
        <p className="muted">Mỗi từ trong Xiu được gắn một nhãn, để bạn biết nên tin vào âm Hán Việt đến đâu.</p>
      </div>
      <div className="lp-grid4">
        {WORDS.map((w) => {
          const chip = transferChip(w.code)!;
          return (
            <div key={w.han} className="tile box lp-tile">
              <span className={CHIP[chip.tone]} style={{ alignSelf: 'flex-start' }}>{chip.label}</span>
              <div className="han" style={{ fontSize: 40, lineHeight: 1.1 }}>{w.han}</div>
              <div className="muted" style={{ fontSize: 13 }}>{w.hv} · {w.py}</div>
              <p style={{ margin: 0, fontSize: 14 }}>{chip.tip}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Method() {
  return (
    <section className="lp-sec" id="cach-hoc">
      <div className="lp-head">
        <span className="lp-kicker">Cách học</span>
        <h2>Một chữ, bốn bước, nhớ lâu</h2>
      </div>
      <ol className="lp-steps">
        {STEPS.map((s, n) => (
          <li key={s.t} className="box lp-step">
            <span className="lp-step-n">{n + 1}</span>
            <span className="seal lp-step-g" aria-hidden>{s.g}</span>
            <div className="col" style={{ gap: 4 }}>
              <b style={{ fontSize: 17 }}>{s.t}</b>
              <span className="muted" style={{ lineHeight: 1.6 }}>{s.d}</span>
            </div>
          </li>
        ))}
      </ol>
      <Memory />
    </section>
  );
}

/** How much of a word stays with you when it comes back on the day you are about to forget it. */
function Memory() {
  const reviews = [
    { label: 'Sau 1 ngày', share: 0.92 },
    { label: 'Sau 4 ngày', share: 0.9 },
    { label: 'Sau 2 tuần', share: 0.9 },
    { label: 'Sau 2 tháng', share: 0.91 },
  ];
  return (
    <div className="box lp-memory">
      <div className="col" style={{ gap: 4 }}>
        <b>Ôn đúng lúc, giữ lại khoảng 90%</b>
        <span className="muted" style={{ fontSize: 14 }}>Mỗi lần ôn đúng hẹn, khoảng cách đến lần sau dài ra, mà phần nhớ được vẫn giữ quanh 90%.</span>
      </div>
      <div className="col" style={{ gap: 10 }}>
        {reviews.map((r, n) => (
          <TravelBar key={r.label} share={r.share} value={r.share * 100} format={(v) => `${Math.round(v)}%`} delayMs={n * 120} height={12} label={r.label} />
        ))}
      </div>
    </div>
  );
}

function Together() {
  return (
    <section className="lp-sec">
      <div className="lp-head">
        <span className="lp-kicker">Học cùng nhau</span>
        <h2>Không giống một ứng dụng học bài</h2>
        <p className="muted">Lướt như mạng xã hội, giữ chuỗi cùng bạn bè, lên bảng vàng mỗi tuần.</p>
      </div>
      <div className="lp-grid4">
        {TOGETHER.map((x) => (
          <div key={x.t} className="tile box lp-tile">
            <span className="seal" style={{ width: 40, height: 40, fontSize: 18, background: 'var(--ink)' }} aria-hidden>{x.g}</span>
            <b style={{ fontSize: 17 }}>{x.t}</b>
            <span className="muted" style={{ fontSize: 14, lineHeight: 1.6 }}>{x.d}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Path() {
  const levels = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  return (
    <section className="lp-sec lp-path">
      <div className="col" style={{ gap: 10 }}>
        <span className="lp-kicker">Lộ trình</span>
        <h2 style={{ margin: 0 }}>Từ chữ đầu tiên đến HSK 9</h2>
        <p className="muted" style={{ margin: 0, lineHeight: 1.6 }}>Theo chuẩn HSK 3.0 mới. Mỗi cấp có chữ, từ, câu đọc ngắn, bài nghe và đề thi thử. HSK 1 miễn phí trọn bộ.</p>
        <div className="lp-levels">
          {levels.map((l) => <span key={l} className={l === 1 ? 'chip chip-teal chip-lg' : 'chip chip-lg'}>HSK {l}</span>)}
        </div>
      </div>
      <Ring rings={[{ share: 1 / 9, colour: () => HUE.jade }, { share: 1, colour: (s) => (s >= 1 ? HUE.gold : HUE.paleGold) }]} size={180} stroke={16} gap={6} label="HSK 1 miễn phí trên 9 cấp">
        {(drawn) => (
          <div className="col" style={{ gap: 0, alignItems: 'center' }}>
            <span className="tabular" style={{ fontSize: 36, fontWeight: 700 }}>{Math.max(1, Math.round((drawn[1] ?? 0) * 9))}</span>
            <span className="muted" style={{ fontSize: 12 }}>cấp HSK</span>
          </div>
        )}
      </Ring>
    </section>
  );
}

function Pricing() {
  return (
    <section className="lp-sec" id="bang-gia">
      <div className="lp-head">
        <span className="lp-kicker">Bảng giá</span>
        <h2>Học miễn phí, nâng cấp khi muốn đi xa hơn</h2>
      </div>
      <div className="lp-plans">
        <div className="box lp-plan">
          <b style={{ fontSize: 20 }}>Miễn phí</b>
          <div className="lp-price">0đ</div>
          <ul>{FREE.map((x) => <li key={x}>{x}</li>)}</ul>
          <Link className="btn btn-soft btn-block" href="/dang-nhap">Bắt đầu</Link>
        </div>
        <div className="lp-plan lp-plan-pro">
          <div className="row"><b style={{ fontSize: 20 }}>Xiu Pro</b><span className="chip" style={{ background: 'var(--gold)', color: 'var(--ink)' }}>Tiết kiệm 17% theo năm</span></div>
          <div className="lp-price">{formatVnd(249000)}<small>/tháng</small></div>
          <div style={{ color: '#cbbfaf', fontSize: 14, marginTop: -6 }}>hoặc {formatVnd(2490000)}/năm</div>
          <ul>{PRO.map((x) => <li key={x}>{x}</li>)}</ul>
          <Link className="btn btn-primary btn-block" href="/dang-nhap?next=/pro">Dùng Xiu Pro</Link>
          <span style={{ color: '#a59888', fontSize: 12 }}>Trên web trả trước, không tự gia hạn. Xem <Link href="/chinh-sach-thanh-toan" style={{ textDecoration: 'underline' }}>thanh toán và hoàn tiền</Link>.</span>
        </div>
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section className="lp-sec" id="hoi-dap">
      <div className="lp-head"><span className="lp-kicker">Hỏi đáp</span><h2>Câu hỏi thường gặp</h2></div>
      <div className="lp-faq">
        {FAQ.map((f) => (
          <details key={f.q} className="box">
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
