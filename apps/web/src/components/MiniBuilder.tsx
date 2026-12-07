'use client';
import { useState } from 'react';
import type { MiniCard } from '@xiu/core';
import { charMap, requestModeration } from '@/lib/data';
import { supabase } from '@/lib/supabase';

const blank = (): MiniCard => ({ hanzi: '', question: 'Nghĩa là gì?', options: ['', '', '', ''], answer: 0, explain: '' });

/** Bài mini: a verified creator builds 5 to 10 question cards that play inside the feed. */
export function MiniBuilder({ uid }: { uid: string }) {
  const [title, setTitle] = useState('');
  const [cards, setCards] = useState<MiniCard[]>([blank(), blank(), blank(), blank(), blank()]);
  const [msg, setMsg] = useState('');
  const [open, setOpen] = useState(false);
  const set = (i: number, c: Partial<MiniCard>) => setCards(cards.map((x, k) => (k === i ? { ...x, ...c } : x)));

  async function publish() {
    setMsg('');
    const m = await charMap();
    const bad = cards.findIndex((c) => !m.has(c.hanzi) || !c.question.trim() || c.options.some((o) => !o.trim()));
    if (bad >= 0) { setMsg(`Thẻ ${bad + 1}: cần một chữ HSK có trong Xiu, câu hỏi và đủ 4 đáp án.`); return; }
    const { data, error } = await supabase().from('posts').insert({
      author_id: uid, kind: 'lesson', body: title.trim() || 'Bài mini', cards: cards.map((c) => ({ ...c, explain: c.explain?.trim() || undefined })),
      tags: [...new Set(cards.map((c) => c.hanzi))],
    }).select('id').single();
    if (error) { setMsg(error.message); return; }
    requestModeration(data.id);
    setMsg('Đã đăng bài mini lên feed.');
    setCards([blank(), blank(), blank(), blank(), blank()]); setTitle('');
  }

  if (!open) return <button className="btn btn-dark" onClick={() => setOpen(true)} style={{ alignSelf: 'flex-start' }}>+ Bài mini (5 đến 10 thẻ hỏi đáp)</button>;
  return (
    <section className="box col" style={{ padding: 16, gap: 10 }}>
      <div className="row"><b className="grow">Bài mini</b><button className="btn btn-soft btn-sm" onClick={() => setOpen(false)}>Đóng</button></div>
      <input className="input" placeholder="Tên bài, ví dụ 5 chữ về ăn uống" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
      {cards.map((c, i) => (
        <div key={i} className="col" style={{ gap: 6, padding: 10, borderRadius: 12, background: 'var(--paper-2)' }}>
          <div className="row" style={{ gap: 6 }}>
            <span className="muted">{i + 1}</span>
            <input className="input han" style={{ width: 64, fontSize: 24, textAlign: 'center' }} maxLength={1} placeholder="字" value={c.hanzi} onChange={(e) => set(i, { hanzi: e.target.value.trim() })} />
            <input className="input grow" placeholder="Câu hỏi" value={c.question} onChange={(e) => set(i, { question: e.target.value })} />
            {cards.length > 5 && <button className="btn btn-icon btn-sm" aria-label="Xoá thẻ" onClick={() => setCards(cards.filter((_, k) => k !== i))}>✕</button>}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {c.options.map((o, k) => (
              <label key={k} className="row" style={{ gap: 6 }}>
                <input type="radio" name={`ans-${i}`} checked={c.answer === k} onChange={() => set(i, { answer: k })} aria-label="Đáp án đúng" />
                <input className="input grow" placeholder={`Đáp án ${k + 1}`} value={o} onChange={(e) => set(i, { options: c.options.map((x, j) => (j === k ? e.target.value : x)) })} />
              </label>
            ))}
          </div>
          <input className="input" placeholder="Giải thích ngắn (không bắt buộc)" value={c.explain} onChange={(e) => set(i, { explain: e.target.value })} />
        </div>
      ))}
      <div className="actions">
        {cards.length < 10 && <button className="btn btn-soft" onClick={() => setCards([...cards, blank()])}>+ Thêm thẻ</button>}
        <button className="btn btn-primary" onClick={publish}>Đăng lên feed</button>
        {msg && <span className="chip">{msg}</span>}
      </div>
      <span className="muted" style={{ fontSize: 12 }}>Chọn nút tròn bên đáp án đúng. Người học trả lời đúng thì chữ vào lịch ôn của họ.</span>
    </section>
  );
}
