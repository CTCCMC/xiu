'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Shell, Seal } from '@/components/Shell';
import { useAuth } from '@/lib/auth';
import { type QuizState, nextLive, quizAnswer, quizClock, quizJoin, quizState } from '@/lib/more';
import { RollingNumber, useFlip } from '@/components/motion';
import { clockColour } from '@xiu/core';

const fmt = (d: Date) => d.toLocaleString('vi-VN', { weekday: 'long', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });

export default function LiveQuizPage() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [room, setRoom] = useState<string | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  useEffect(() => { nextLive().then(setNext); }, []);

  async function join(practice: boolean) {
    setMsg('');
    const r = await quizJoin(practice);
    if (r.room) setRoom(r.room);
    else if (r.error === 'not_open') setMsg(`Phòng mở trước giờ thi 15 phút. Hẹn bạn ${fmt(new Date(r.starts_at!))}.`);
    else setMsg('Trận tuần này đã bắt đầu quá 2 phút, không vào được nữa. Thử phòng luyện nhé.');
  }

  if (room && uid) return <Shell><Room room={room} uid={uid} onLeave={() => setRoom(null)} /></Shell>;

  return (
    <Shell>
      <div className="page page-narrow">
        <PageHeader title="Phòng thi Live" sub="Đấu nhanh chữ Hán với cả nước mỗi tối Chủ nhật." />
        <div className="box col" style={{ padding: 20, gap: 10, background: 'var(--ink)', color: 'var(--paper)' }}>
          <span className="chip chip-seal" style={{ alignSelf: 'flex-start' }}>Tối Chủ nhật, 20:00</span>
          <b style={{ fontSize: 22 }}>30 câu, 10 phút, tối đa 50 người một phòng</b>
          <span style={{ opacity: 0.8 }}>Mỗi câu 15 giây. Đúng và nhanh thì điểm cao hơn. Mỗi câu đúng ở trận tuần được +2 điểm Bảng vàng.</span>
          {next && <span>Trận tới: <b>{fmt(new Date(next))}</b></span>}
          <div className="actions">
            <button className="btn btn-primary btn-lg" onClick={() => join(false)}>Vào trận tuần</button>
            <button className="btn btn-soft btn-lg" onClick={() => join(true)}>Phòng luyện</button>
          </div>
          <span style={{ opacity: 0.7, fontSize: 13 }}>Phòng luyện mở bất cứ lúc nào, bắt đầu sau 20 giây.</span>
          {msg && <span style={{ color: 'var(--gold)' }}>{msg}</span>}
        </div>
        <p className="muted" style={{ margin: 0 }}>Câu hỏi lấy từ chữ HSK 1 và 2: nghĩa, cách đọc và âm Hán Việt. Bảng xếp hạng cập nhật mỗi giây.</p>
      </div>
    </Shell>
  );
}

function Room({ room, uid, onLeave }: { room: string; uid: string; onLeave: () => void }) {
  const [s, setS] = useState<QuizState | null>(null);
  const [offset, setOffset] = useState(0);
  const [, tick] = useState(0);
  const [picked, setPicked] = useState<{ idx: number; choice: number } | null>(null);
  const busy = useRef(false);

  const load = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const t0 = Date.now();
    const st = await quizState(room);
    busy.current = false;
    if (!st) return;
    setOffset(new Date(st.now).getTime() - (t0 + Date.now()) / 2);
    setS(st);
  }, [room]);

  useEffect(() => {
    load();
    const a = setInterval(load, 1000);
    const b = setInterval(() => tick((x) => x + 1), 200);
    return () => { clearInterval(a); clearInterval(b); };
  }, [load]);

  const boardRef = useFlip<HTMLDivElement>();
  if (!s) return <p className="muted">Đang vào phòng...</p>;
  const clock = quizClock(s, offset);
  const myChoice = s.my_choice ?? (picked?.idx === s.idx ? picked.choice : null);

  async function answer(i: number) {
    if (!s || s.phase !== 'question' || myChoice != null) return;
    setPicked({ idx: s.idx, choice: i });
    await quizAnswer(room, s.idx, i);
    load();
  }

  return (
    <div className="page page-wide quiz-grid">
      <div className="col" style={{ gap: 14, minWidth: 0 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="chip">{s.kind === 'weekly' ? 'Trận tuần' : 'Phòng luyện'} · {s.players} người</span>
          {s.me && <span className="chip chip-teal">{s.me.score} điểm · hạng {s.me.rank}</span>}
        </div>

        {s.phase === 'lobby' && (
          <div className="box col" style={{ padding: 32, alignItems: 'center', gap: 8 }}>
            <span className="muted">Bắt đầu sau</span>
            <b style={{ fontSize: 64, fontVariantNumeric: 'tabular-nums' }}>{Math.ceil(clock.left) > 60 ? `${Math.floor(clock.left / 60)}:${String(Math.ceil(clock.left) % 60).padStart(2, '0')}` : Math.ceil(clock.left)}</b>
            <span className="muted">{s.count} câu · 15 giây mỗi câu</span>
          </div>
        )}

        {(s.phase === 'question' || s.phase === 'reveal') && s.question && (
          <div className="box col rise" key={s.idx} style={{ padding: 28, gap: 16 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="muted">Câu {s.idx + 1}/{s.count}</span>
              <span className="tabular" style={{ fontWeight: 700, color: s.phase === 'question' ? clockColour(clock.left / 15) : undefined, transition: 'color .5s ease-out' }}>{s.phase === 'question' ? `${Math.ceil(clock.left)}s` : 'Đáp án'}</span>
            </div>
            <div style={{ height: 6, borderRadius: 3, background: 'var(--paper-2)', overflow: 'hidden' }}>
              <div style={{ height: 6, borderRadius: 3, background: clockColour(clock.left / 15), width: `${s.phase === 'question' ? (clock.left / 15) * 100 : 0}%`, transition: 'width .2s linear, background-color .5s ease-out' }} />
            </div>
            <div className="han" style={{ fontSize: 120, textAlign: 'center', lineHeight: 1.1 }}>{s.question.hanzi}</div>
            <b style={{ textAlign: 'center', fontSize: 22 }}>{s.question.prompt}</b>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
              {s.question.options.map((o, i) => {
                const right = s.phase === 'reveal' && s.answer === i;
                const wrong = s.phase === 'reveal' && myChoice === i && s.answer !== i;
                const cls = right ? 'right' : wrong ? 'wrong' : myChoice === i ? 'picked' : s.phase === 'reveal' || myChoice != null ? 'dim' : '';
                return (
                  <button key={i} onClick={() => answer(i)} disabled={s.phase !== 'question' || myChoice != null} className={'btn opt ' + cls}>{o}</button>
                );
              })}
            </div>
            {s.phase === 'reveal' && <span className={s.my_points ? 'stamp' : undefined} style={{ textAlign: 'center', fontWeight: 700, color: s.my_points ? 'var(--teal)' : undefined }}>{s.my_points ? <>+<RollingNumber value={s.my_points} /> điểm</> : myChoice == null ? 'Bạn chưa trả lời câu này' : 'Chưa đúng, câu sau nhé'}</span>}
          </div>
        )}

        {s.phase === 'done' && (
          <div className="box col" style={{ padding: 24, gap: 10, alignItems: 'center' }}>
            <b style={{ fontSize: 26 }}>Hết giờ!</b>
            {s.me && <span style={{ fontSize: 18 }}>Bạn hạng <b>{s.me.rank}</b> với {s.me.score} điểm, đúng {s.me.correct}/{s.count} câu.</span>}
            <div className="actions">
              <button className="btn btn-primary" onClick={() => {
                const text = `Mình vừa hạng ${s.me?.rank} Phòng thi Live trên Xiu, đúng ${s.me?.correct}/${s.count} câu. Chủ nhật này đấu không?`;
                if (navigator.share) navigator.share({ text, url: location.origin + '/phong-thi' }).catch(() => {});
                else navigator.clipboard?.writeText(text + ' ' + location.origin + '/phong-thi');
              }}>Khoe kết quả</button>
              <button className="btn btn-soft" onClick={onLeave}>Rời phòng</button>
            </div>
          </div>
        )}
      </div>

      <div ref={boardRef} className="box col" style={{ padding: 18, gap: 6, position: 'sticky', top: 24 }}>
        <b>Bảng xếp hạng <span className="live-dot" style={{ marginLeft: 6, display: s.phase === 'done' ? 'none' : 'inline-block' }} /></b>
        {s.board.map((b, i) => (
          <div key={b.user_id} data-flip={b.user_id} className="row" style={{ gap: 10, padding: '6px 0', fontWeight: b.user_id === uid ? 700 : 400 }}>
            <span style={{ width: 22, textAlign: 'right' }} className="muted">{i + 1}</span>
            <Seal ch={b.seal_char} size={28} />
            <span className="grow" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.display_name}</span>
            <RollingNumber value={b.score} />
          </div>
        ))}
        {!s.board.length && <span className="muted">Chưa có ai.</span>}
      </div>
    </div>
  );
}
