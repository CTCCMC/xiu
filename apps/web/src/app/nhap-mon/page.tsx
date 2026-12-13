'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CastExample, Character } from '@xiu/core';
import { CAST_FINALS, CAST_INITIALS, CAST_TONES, mainMeaning, ownScene, ownStory, sceneLine } from '@xiu/core';
import { Shell } from '@/components/Shell';
import { PageHeader } from '@/components/PageHeader';
import { TravelBar } from '@/components/motion';
import { useAuth } from '@/lib/auth';
import { speak } from '@/lib/speech';
import { charMap, markIntroDone, myCast, setOwnPerson } from '@/lib/data';

const CHAPTERS = ['Cách Xiu dạy', 'Âm đầu là người', 'Vần là nơi chốn', 'Thanh là vị trí', 'Ghép thành cảnh', 'Người của bạn'];
const SAVED = 'xiu-intro-step';

const REGION_SAY: Record<string, string> = {
  'Trong làng': 'Vần bắt đầu bằng a, o, e: những nơi trong làng.',
  'Ngoài đồng': 'Vần bắt đầu bằng i: ra ngoài đồng.',
  'Trên sông': 'Vần bắt đầu bằng u: xuống sông nước.',
  'Trên núi': 'Vần bắt đầu bằng ü: lên núi cao.',
};

const HOUSE_SAY: Record<string, string> = {
  'Môi': 'Phát âm bằng hai môi.',
  'Đầu lưỡi': 'Đầu lưỡi chạm sau răng trên.',
  'Cuống họng': 'Âm bật ra từ cuống lưỡi, gần họng.',
  'Cười': 'Miệng hơi cười, lưỡi phẳng sau răng dưới.',
  'Uốn lưỡi': 'Cong đầu lưỡi lên vòm miệng.',
  'Lưỡi phẳng': 'Lưỡi phẳng, chạm sau răng trên.',
  'Không': 'Không có âm đầu.',
};

/** Pitch on a 1 to 5 scale, the way Chinese tone charts draw it. */
const CONTOUR: Record<number, number[]> = { 1: [5, 5], 2: [3, 5], 3: [2, 1, 4], 4: [5, 1], 5: [3] };

export default function IntroPage() {
  return (
    <Shell>
      <Suspense fallback={null}>
        <Intro />
      </Suspense>
    </Shell>
  );
}

function Intro() {
  const router = useRouter();
  const params = useSearchParams();
  const { session, refresh } = useAuth();
  const uid = session?.user.id;
  const [step, setStep] = useState(0);
  const [chars, setChars] = useState<Map<string, Character> | null>(null);
  const [mine, setMine] = useState<Record<string, string>>({});

  useEffect(() => {
    const asked = Number(params.get('buoc'));
    const saved = Number(typeof window !== 'undefined' ? localStorage.getItem(SAVED) : 0);
    setStep(asked >= 1 && asked <= CHAPTERS.length ? asked - 1 : Math.min(saved || 0, CHAPTERS.length - 1));
  }, [params]);

  useEffect(() => { charMap().then(setChars); }, []);
  useEffect(() => { if (uid) myCast(uid).then(setMine); }, [uid]);

  function go(n: number) {
    setStep(n);
    try { localStorage.setItem(SAVED, String(n)); } catch { /* private mode */ }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function finish() {
    if (uid) { await markIntroDone(uid); await refresh(); }
    try { localStorage.removeItem(SAVED); } catch { /* private mode */ }
    router.push('/');
  }

  const last = step === CHAPTERS.length - 1;
  return (
    <div className="page">
      <PageHeader title="Hệ thống của Xiu" sub="Sáu bài ngắn, khoảng 10 phút. Học một lần, dùng cho mọi chữ." />
      <div className="col" style={{ gap: 8 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <b>Bài {step + 1} / {CHAPTERS.length}: {CHAPTERS[step]}</b>
          <span className="muted tabular" style={{ fontSize: 13 }}>{Math.round(((step + 1) / CHAPTERS.length) * 100)}%</span>
        </div>
        <TravelBar share={(step + 1) / CHAPTERS.length} height={6} interactive={false} />
        <div className="seg" role="tablist" aria-label="Các bài">
          {CHAPTERS.map((c, i) => (
            <button key={c} role="tab" aria-selected={i === step} onClick={() => go(i)}>{i + 1}</button>
          ))}
        </div>
      </div>

      <div className="box card-pad col rise" key={step} style={{ gap: 16 }}>
        {step === 0 && <Overview chars={chars} mine={mine} />}
        {step === 1 && <Initials />}
        {step === 2 && <Finals />}
        {step === 3 && <Tones />}
        {step === 4 && <BuildScene chars={chars} />}
        {step === 5 && <OwnCast uid={uid} mine={mine} setMine={setMine} />}
      </div>

      <div className="row" style={{ justifyContent: 'space-between' }}>
        <button className="btn btn-soft" disabled={step === 0} onClick={() => go(step - 1)}>← Bài trước</button>
        {last
          ? <button className="btn btn-primary btn-lg" onClick={finish}>Xong, bắt đầu học chữ</button>
          : <button className="btn btn-primary btn-lg" onClick={() => go(step + 1)}>Bài tiếp →</button>}
      </div>
    </div>
  );
}

/* ---------- 1. The method in one character ---------- */

function Overview({ chars, mine }: { chars: Map<string, Character> | null; mine: Record<string, string> }) {
  const ch = chars?.get('好');
  const sc = ownScene(ch?.scene, mine);
  return (
    <>
      <h2 className="section-title">Mỗi chữ Hán có ba thứ cần nhớ</h2>
      <p style={{ margin: 0, lineHeight: 1.6 }}>
        <b>Hình</b> (chữ gồm những bộ phận nào), <b>âm</b> (đọc thế nào, thanh mấy) và <b>nghĩa</b>.
        Học vẹt ba thứ rời nhau thì nhanh quên. Xiu buộc cả ba vào <b>một cảnh</b> bạn có thể nhìn thấy trong đầu.
      </p>
      {ch && sc && (
        <div className="col" style={{ gap: 12, padding: 16, borderRadius: 14, background: 'var(--paper)' }}>
          <div className="row" style={{ gap: 16, flexWrap: 'wrap' }}>
            <button className="han" onClick={() => speak(ch.hanzi)} aria-label="Nghe 好"
              style={{ fontSize: 72, lineHeight: 1, border: 0, background: 'none', cursor: 'pointer', color: 'var(--ink)' }}>{ch.hanzi}</button>
            <div className="col" style={{ gap: 4 }}>
              <div style={{ fontSize: 20, fontWeight: 700 }}>{ch.pinyin} · {ch.hanviet}</div>
              <div className="muted">{mainMeaning(ch)}</div>
            </div>
          </div>
          <Line n="Hình" text={ch.components.map((c) => `${c.glyph} ${c.name ?? ''}`.trim()).join(' + ')} />
          <Line n="Âm" text={`${sc.initial} → ${sc.person} (người), ${sc.final} → ${sc.place} (nơi), thanh ${sc.tone} → ${sc.spot} (vị trí)`} />
          <Line n="Cảnh" text={sceneLine(sc)} />
          <Line n="Câu nhớ" text={ownStory(ch.story, ch.scene, mine) ?? ''} strong />
        </div>
      )}
      <h2 className="section-title">Vì sao cách này hiệu quả</h2>
      <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
        <li><b>Hình ảnh cộng lời</b> nhớ lâu hơn chỉ lời (mã hoá kép).</li>
        <li><b>Đặt vào một nơi chốn</b> quen thuộc là cách các nhà vô địch trí nhớ dùng (cung điện ký ức).</li>
        <li><b>Tự gợi lại</b> thay vì đọc lại: Xiu hỏi bạn, không đưa đáp án trước.</li>
        <li><b>Ôn đúng lúc sắp quên</b>: lịch ôn tự điều chỉnh theo từng chữ.</li>
      </ul>
      <p className="muted" style={{ margin: 0 }}>Năm bài sau dạy bạn bộ người, nơi chốn và vị trí. Chỉ 22 người, 38 nơi và 5 vị trí là đủ cho mọi âm tiếng Trung.</p>
    </>
  );
}

function Line({ n, text, strong }: { n: string; text: string; strong?: boolean }) {
  return (
    <div className="row" style={{ alignItems: 'flex-start', gap: 10 }}>
      <span className="chip" style={{ minWidth: 64, justifyContent: 'center' }}>{n}</span>
      <span style={{ lineHeight: 1.5, fontWeight: strong ? 700 : 400 }}>{text}</span>
    </div>
  );
}

/* ---------- 2. Initials are people ---------- */

function Initials() {
  const houses = useMemo(() => groupBy(CAST_INITIALS, (i) => i.house), []);
  const quiz = useMemo(() => pickQuiz(CAST_INITIALS.filter((i) => i.initial), 6).map((i) => ({
    prompt: <span>Âm đầu <b style={{ fontSize: 22 }}>{i.initial}</b> là ai?</span>,
    play: i.examples[0]?.hanzi,
    answer: i.person,
    options: options(i.person, CAST_INITIALS.map((x) => x.person)),
    why: i.picture,
  })), []);
  return (
    <>
      <h2 className="section-title">Mỗi âm đầu là một nhân vật cổ tích</h2>
      <p style={{ margin: 0, lineHeight: 1.6 }}>
        Âm đầu là phần trước của âm tiết: <b>h</b> trong hǎo, <b>zh</b> trong zhōng. Mỗi âm đầu là một nhân vật bạn đã biết từ nhỏ.
        Tên nhân vật bắt đầu bằng hoặc gần giống âm đó, nên nhìn chữ cái là nhớ ra người. Các âm cùng cách phát âm ở chung một nhà.
        Bấm một người để nghe chữ ví dụ.
      </p>
      {[...houses].map(([house, list]) => (
        <div key={house} className="col" style={{ gap: 8 }}>
          <div><b>Nhà {house}</b> <span className="muted" style={{ fontSize: 13 }}>· {HOUSE_SAY[house] ?? ''}</span></div>
          <div className="tiles">
            {list.map((i) => (
              <Card key={i.person} big={i.initial || 'ø'} title={i.person} sub={i.picture} tip={i.tip} examples={i.examples} />
            ))}
          </div>
        </div>
      ))}
      <Quiz title="Thử nhớ người" items={quiz} />
    </>
  );
}

/* ---------- 3. Finals are places ---------- */

function Finals() {
  const regions = useMemo(() => groupBy(CAST_FINALS, (f) => f.region), []);
  const quiz = useMemo(() => pickQuiz(CAST_FINALS, 6).map((f) => ({
    prompt: <span>Vần <b style={{ fontSize: 22 }}>{f.final}</b> là nơi nào?</span>,
    play: f.examples[0]?.hanzi,
    answer: f.place,
    options: options(f.place, CAST_FINALS.map((x) => x.place)),
    why: f.tip,
  })), []);
  return (
    <>
      <h2 className="section-title">Mỗi vần là một nơi chốn</h2>
      <p style={{ margin: 0, lineHeight: 1.6 }}>
        Vần là phần còn lại sau âm đầu: <b>ao</b> trong hǎo. Nơi chốn chia theo chữ cái đầu của vần, nên bạn đoán được vùng trước khi nhớ ra nơi.
      </p>
      <div className="col" style={{ gap: 6, padding: 14, borderRadius: 14, background: 'var(--paper)' }}>
        {Object.entries(REGION_SAY).map(([r, s]) => <div key={r}><b>{r}</b>: {s.split(': ')[0]}.</div>)}
        <div><b>Phòng nhỏ</b>: vần kết thúc bằng -n là một căn phòng nhỏ, kín.</div>
        <div><b>Vang</b>: vần kết thúc bằng -ng là chỗ rộng, nói có tiếng vang.</div>
      </div>
      {[...regions].map(([region, list]) => (
        <div key={region} className="col" style={{ gap: 8 }}>
          <b>{region}</b>
          <div className="tiles">
            {list.map((f) => <Card key={f.final} big={f.final} title={f.place} tip={f.tip} examples={f.examples} />)}
          </div>
        </div>
      ))}
      <Quiz title="Thử nhớ nơi" items={quiz} />
    </>
  );
}

/* ---------- 4. Tones are spots ---------- */

function Tones() {
  const quiz = useMemo(() => pickQuiz(CAST_TONES.filter((t) => t.examples.length), 5).map((t, i) => ({
    prompt: <span>Nghe chữ này. Thanh mấy, ở vị trí nào?</span>,
    play: t.examples[i % t.examples.length]?.hanzi,
    autoPlay: true,
    answer: t.spot,
    options: CAST_TONES.map((x) => x.spot),
    why: t.tip,
  })), []);
  return (
    <>
      <h2 className="section-title">Mỗi thanh là một vị trí trong cảnh</h2>
      <p style={{ margin: 0, lineHeight: 1.6 }}>
        Tiếng Trung có bốn thanh và một thanh nhẹ. Thanh cho biết người đứng ở đâu so với nơi chốn: ở <b>trên</b>, đi <b>lên</b>,
        ở <b>dưới</b>, đi <b>xuống</b>, hay đứng <b>ngoài</b>. Hướng của vị trí cũng là hướng của giọng.
      </p>
      <div className="tiles" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
        {CAST_TONES.map((t) => (
          <button key={t.tone} className="tile lift col" onClick={() => t.examples[0] && speak(t.examples[0].hanzi)}
            style={{ alignItems: 'stretch', gap: 6, textAlign: 'left', cursor: 'pointer' }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <b style={{ fontSize: 20 }}>{t.spot}</b>
              <span className="chip">{t.tone === 5 ? 'Thanh nhẹ' : `Thanh ${t.tone}`}</span>
            </div>
            <Contour tone={t.tone} />
            <span style={{ fontSize: 13, lineHeight: 1.4 }}>{t.tip}</span>
            {t.examples[0] && <span className="muted" style={{ fontSize: 13 }}>▶ <span className="han">{t.examples[0].hanzi}</span> {t.examples[0].pinyin}</span>}
          </button>
        ))}
      </div>
      <Quiz title="Nghe và chọn vị trí" items={quiz} />
    </>
  );
}

function Contour({ tone }: { tone: number }) {
  const pts = CONTOUR[tone] ?? [3];
  const w = 120, h = 56;
  const y = (p: number) => h - 6 - ((p - 1) / 4) * (h - 12);
  const xs = pts.length === 1 ? [w / 2] : pts.map((_, i) => 10 + (i * (w - 20)) / (pts.length - 1));
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden style={{ maxWidth: '100%' }}>
      {[1, 2, 3, 4, 5].map((p) => <line key={p} x1={0} x2={w} y1={y(p)} y2={y(p)} stroke="var(--line)" strokeWidth={1} />)}
      {pts.length === 1
        ? <circle cx={xs[0]} cy={y(pts[0])} r={5} fill="var(--seal)" />
        : <polyline points={pts.map((p, i) => `${xs[i]},${y(p)}`).join(' ')} fill="none" stroke="var(--seal)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

/* ---------- 5. Put a scene together ---------- */

function BuildScene({ chars }: { chars: Map<string, Character> | null }) {
  const rounds = useMemo(() => {
    if (!chars) return [];
    const pool = [...chars.values()].filter((c) => c.scene?.initial && c.scene.place && c.scene.spot).slice(0, 80);
    return pickQuiz(pool, 3);
  }, [chars]);
  const [i, setI] = useState(0);
  if (!rounds.length) return <p className="muted">Đang tải chữ...</p>;
  if (i >= rounds.length) {
    return (
      <>
        <h2 className="section-title">Bạn đã tự dựng được cảnh</h2>
        <p style={{ margin: 0, lineHeight: 1.6 }}>
          Mỗi chữ mới, Xiu cho bạn cảnh có sẵn, rồi thêm các bộ phận của chữ vào cảnh đó thành một câu nhớ.
          Câu bạn tự viết lại theo cách của mình sẽ nhớ lâu hơn câu có sẵn, nên ở bước Câu nhớ luôn có nút viết câu của bạn.
        </p>
        <button className="btn btn-soft" onClick={() => setI(0)}>Làm lại</button>
      </>
    );
  }
  return <Round key={i} ch={rounds[i]} n={i + 1} of={rounds.length} onNext={() => setI(i + 1)} />;
}

function Round({ ch, n, of, onNext }: { ch: Character; n: number; of: number; onNext: () => void }) {
  const sc = ch.scene!;
  const people = useMemo(() => options(sc.person!, CAST_INITIALS.map((x) => x.person)), [sc.person]);
  const places = useMemo(() => options(sc.place!, CAST_FINALS.map((x) => x.place)), [sc.place]);
  const [person, setPerson] = useState<string | null>(null);
  const [spot, setSpot] = useState<string | null>(null);
  const [place, setPlace] = useState<string | null>(null);
  const done = person === sc.person && spot === sc.spot && place === sc.place;
  return (
    <>
      <h2 className="section-title">Dựng cảnh {n} / {of}</h2>
      <div className="row" style={{ gap: 16 }}>
        <button className="han" onClick={() => speak(ch.hanzi)} aria-label={`Nghe ${ch.hanzi}`}
          style={{ fontSize: 64, lineHeight: 1, border: 0, background: 'none', cursor: 'pointer', color: 'var(--ink)' }}>{ch.hanzi}</button>
        <div className="col" style={{ gap: 2 }}>
          <b style={{ fontSize: 24 }}>{ch.pinyin}</b>
          <span className="muted">âm đầu {sc.initial} · vần {sc.final} · thanh {sc.tone === 5 ? 'nhẹ' : sc.tone}</span>
        </div>
      </div>
      <Pick label={`Ai? (âm đầu ${sc.initial})`} options={people} value={person} answer={sc.person!} onPick={setPerson} />
      <Pick label={`Ở đâu? (thanh ${sc.tone === 5 ? 'nhẹ' : sc.tone})`} options={CAST_TONES.map((t) => t.spot)} value={spot} answer={sc.spot!} onPick={setSpot} />
      <Pick label={`Nơi nào? (vần ${sc.final})`} options={places} value={place} answer={sc.place!} onPick={setPlace} />
      {done && (
        <div className="col rise" style={{ gap: 8, padding: 14, borderRadius: 14, background: 'var(--teal-soft)' }}>
          <b>{sceneLine(sc)}</b>
          {ch.story && <span style={{ lineHeight: 1.5 }}>Câu nhớ: {ch.story}</span>}
          <button className="btn btn-primary" onClick={onNext} style={{ alignSelf: 'flex-start' }}>Tiếp</button>
        </div>
      )}
    </>
  );
}

function Pick({ label, options: opts, value, answer, onPick }: { label: string; options: string[]; value: string | null; answer: string; onPick: (v: string) => void }) {
  const right = value === answer;
  return (
    <div className="col" style={{ gap: 6 }}>
      <b style={{ fontSize: 14 }}>{label}</b>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {opts.map((o) => {
          const picked = value === o;
          return (
            <button key={o} className={'chip chip-lg' + (picked ? (right ? ' chip-teal' : ' chip-seal') : '')}
              onClick={() => onPick(o)} aria-pressed={picked} disabled={right && !picked} style={{ cursor: 'pointer', border: 0 }}>
              {o}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- 6. Your own people ---------- */

function OwnCast({ uid, mine, setMine }: { uid?: string; mine: Record<string, string>; setMine: (m: Record<string, string>) => void }) {
  const [draft, setDraft] = useState<Record<string, string>>(mine);
  const [saved, setSaved] = useState<string | null>(null);
  useEffect(() => { setDraft(mine); }, [mine]);
  async function save(initial: string) {
    if (!uid) return;
    const v = (draft[initial] ?? '').trim();
    if ((mine[initial] ?? '') === v) return;
    await setOwnPerson(uid, initial, v || null);
    const next = { ...mine };
    if (v) next[initial] = v; else delete next[initial];
    setMine(next);
    setSaved(initial);
  }
  return (
    <>
      <h2 className="section-title">Đổi sang người bạn quen (không bắt buộc)</h2>
      <p style={{ margin: 0, lineHeight: 1.6 }}>
        Người bạn biết ngoài đời dễ hiện lên trong đầu hơn nhân vật cổ tích. Nếu bạn có ai đó tên bắt đầu bằng âm này
        (bố, mẹ, bạn thân, thần tượng), gõ vào đây. Mọi cảnh và câu nhớ của Xiu sẽ dùng người của bạn. Để trống thì giữ nhân vật của Xiu.
      </p>
      {!uid && <p className="muted">Đăng nhập để lưu người của bạn.</p>}
      <div className="col" style={{ gap: 8 }}>
        {CAST_INITIALS.map((i) => (
          <label key={i.person} className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <span style={{ width: 44, fontWeight: 700, fontSize: 18 }}>{i.initial || 'ø'}</span>
            <span style={{ width: 150 }} className="muted">{i.person}</span>
            <input className="input grow" style={{ minWidth: 180 }} placeholder="Người của bạn" maxLength={40}
              value={draft[i.initial] ?? ''} disabled={!uid}
              onChange={(e) => setDraft({ ...draft, [i.initial]: e.target.value })}
              onBlur={() => save(i.initial)}
              onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
            {saved === i.initial && <span className="chip chip-teal">Đã lưu</span>}
          </label>
        ))}
      </div>
      <p className="muted" style={{ margin: 0 }}>Đổi lại bất cứ lúc nào trong Tôi → Người của bạn.</p>
      <Link className="btn btn-soft" href="/" style={{ alignSelf: 'flex-start' }}>Để sau</Link>
    </>
  );
}

/* ---------- shared pieces ---------- */

function Card({ big, title, sub, tip, examples }: { big: string; title: string; sub?: string; tip: string; examples: CastExample[] }) {
  const ex = examples[0];
  return (
    <button className="tile lift col" onClick={() => ex && speak(ex.hanzi)}
      style={{ alignItems: 'stretch', gap: 4, textAlign: 'left', cursor: ex ? 'pointer' : 'default' }}>
      <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
        <b style={{ fontSize: 22 }}>{big}</b>
        {ex && <span className="muted" style={{ fontSize: 13 }}>▶ <span className="han">{ex.hanzi}</span> {ex.pinyin}</span>}
      </div>
      <b>{title}</b>
      {sub && <span style={{ fontSize: 13, lineHeight: 1.4 }}>{sub}</span>}
      <span className="muted" style={{ fontSize: 12, lineHeight: 1.4 }}>{tip}</span>
    </button>
  );
}

type QuizItem = { prompt: ReactNode; play?: string; autoPlay?: boolean; answer: string; options: string[]; why?: string };

function Quiz({ title, items }: { title: string; items: QuizItem[] }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  const [open, setOpen] = useState(false);
  const q = items[i];
  if (!open) return <button className="btn btn-dark" style={{ alignSelf: 'flex-start' }} onClick={() => { setOpen(true); if (items[0]?.autoPlay && items[0].play) speak(items[0].play); }}>{title} ({items.length} câu)</button>;
  if (!q) {
    return (
      <div className="col rise" style={{ gap: 8, padding: 14, borderRadius: 14, background: 'var(--paper)' }}>
        <b>Đúng {right} / {items.length}.</b>
        <span className="muted">{right === items.length ? 'Giỏi lắm. Sang bài tiếp.' : 'Không sao, mỗi lần học chữ mới bạn sẽ gặp lại họ.'}</span>
        <button className="btn btn-soft" style={{ alignSelf: 'flex-start' }} onClick={() => { setI(0); setRight(0); setPicked(null); }}>Làm lại</button>
      </div>
    );
  }
  function pick(o: string) {
    if (picked) return;
    setPicked(o);
    if (o === q.answer) setRight((r) => r + 1);
  }
  function next() {
    const n = items[i + 1];
    setPicked(null);
    setI(i + 1);
    if (n?.autoPlay && n.play) speak(n.play);
  }
  return (
    <div className="col" style={{ gap: 10, padding: 14, borderRadius: 14, background: 'var(--paper)' }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span>{q.prompt}</span>
        <span className="muted tabular" style={{ fontSize: 13 }}>{i + 1}/{items.length}</span>
      </div>
      {q.play && <button className="btn btn-soft btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => speak(q.play!)}>Nghe ▶</button>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
        {q.options.map((o) => {
          const show = picked !== null;
          const bg = show && o === q.answer ? 'var(--teal-soft)' : show && o === picked ? '#f6ddd5' : undefined;
          return <button key={o} className="opt" onClick={() => pick(o)} style={{ background: bg }} disabled={show && o !== picked && o !== q.answer}>{o}</button>;
        })}
      </div>
      {picked && (
        <div className="col rise" style={{ gap: 6 }}>
          <span>{picked === q.answer ? 'Đúng.' : <>Chưa đúng, đáp án là <b>{q.answer}</b>.</>} {q.why && <span className="muted">{q.why}</span>}</span>
          <button className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={next} autoFocus>Tiếp ↵</button>
        </div>
      )}
    </div>
  );
}

function groupBy<T>(list: T[], key: (t: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of list) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
  return m;
}

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function pickQuiz<T>(list: T[], n: number): T[] { return shuffle(list).slice(0, n); }

/** The right answer plus three different wrong ones, shuffled. */
function options(answer: string, all: string[]): string[] {
  return shuffle([answer, ...shuffle([...new Set(all)].filter((x) => x !== answer)).slice(0, 3)]);
}
