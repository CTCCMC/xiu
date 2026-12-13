// FSRS scheduling on top of ts-fsrs, mapped to the `cards` table shape.
import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs';
import type { CardRow, ItemType } from './types';

export const GRADES = [
  { rating: 1 as Grade, key: '1', label: 'Quên' },
  { rating: 2 as Grade, key: '2', label: 'Khó' },
  { rating: 3 as Grade, key: '3', label: 'Được' },
  { rating: 4 as Grade, key: '4', label: 'Dễ' },
] as const;

const scheduler = fsrs({ request_retention: 0.9, maximum_interval: 3650, enable_fuzz: true });

export function toFsrsCard(row?: Partial<CardRow> | null): Card {
  if (!row || !row.due) return createEmptyCard(new Date());
  return {
    due: new Date(row.due),
    stability: row.stability ?? 0,
    difficulty: row.difficulty ?? 0,
    scheduled_days: row.scheduled_days ?? 0,
    learning_steps: row.learning_steps ?? 0,
    reps: row.reps ?? 0,
    lapses: row.lapses ?? 0,
    state: (row.state ?? 0) as Card['state'],
    last_review: row.last_review ? new Date(row.last_review) : undefined,
  };
}

export function fromFsrsCard(userId: string, itemType: ItemType, itemId: string, c: Card): CardRow {
  const last = c.last_review ? new Date(c.last_review) : null;
  return {
    user_id: userId,
    item_type: itemType,
    item_id: itemId,
    due: new Date(c.due).toISOString(),
    stability: c.stability,
    difficulty: c.difficulty,
    elapsed_days: last ? Math.max(0, Math.round((Date.now() - last.getTime()) / 86400000)) : 0,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: last ? last.toISOString() : null,
  };
}

/** Grades a card and returns the updated row. */
export function review(row: Partial<CardRow> | null, userId: string, itemType: ItemType, itemId: string, grade: Grade, now = new Date()): CardRow {
  const next = scheduler.next(toFsrsCard(row), now, grade);
  return fromFsrsCard(userId, itemType, itemId, next.card);
}

/** Human interval label for each grade button, e.g. "<1 phút", "4 ngày". */
export function previewIntervals(row: Partial<CardRow> | null, now = new Date()): Record<number, string> {
  const preview = scheduler.repeat(toFsrsCard(row), now) as unknown as Record<number, { card: Card }>;
  const out: Record<number, string> = {};
  for (const g of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy]) {
    const due = new Date(preview[g].card.due).getTime();
    out[g] = intervalLabel(due - now.getTime());
  }
  return out;
}

export function intervalLabel(ms: number): string {
  const min = ms / 60000;
  if (min < 1) return '<1 phút';
  if (min < 60) return `${Math.round(min)} phút`;
  const h = min / 60;
  if (h < 24) return `${Math.round(h)} giờ`;
  const d = h / 24;
  if (d < 31) return `${Math.round(d)} ngày`;
  const mo = d / 30;
  if (mo < 12) return `${Math.round(mo)} tháng`;
  return `${(d / 365).toFixed(1)} năm`;
}

/**
 * The grade Xiu gives an answer, so the learner never has to judge themselves (docs/METHOD.md, "Grading").
 * FSRS already weighs how long it has been since the last review; this only decides HOW the recall went,
 * from what the app saw: right on the first try or not, a hint, a tone slip, and speed against the
 * learner's OWN usual time for that kind of answer (response time tracks memory strength; Mettler,
 * Massey & Kellman 2016). Easy is held back for a fast answer on a card already in review, because a
 * fast answer in the first days is still short-term memory.
 */
export interface AnswerFacts {
  correct: boolean;
  /** 1 = right the first time; 2 = right after one retry. */
  attempts: number;
  hint?: boolean;
  /** The syllable was right and only the tone was wrong at some point. */
  toneSlip?: boolean;
  /** Gave up and looked at the answer. */
  revealed?: boolean;
  ms: number;
  /** The learner's median time for a correct answer in this mode; null until there are 10 of them. */
  usualMs?: number | null;
  /** FSRS state of the card before this answer: 0 new, 1 learning, 2 review, 3 relearning. */
  state?: number;
}

export interface AutoGrade { grade: Grade; why: string }

export const USUAL_MS_DEFAULT = 6000;

export function autoGrade(f: AnswerFacts): AutoGrade {
  if (!f.correct || f.revealed) return { grade: Rating.Again as Grade, why: f.revealed ? 'Bạn đã xem đáp án' : 'Chưa nhớ ra' };
  if (f.attempts > 1) return { grade: Rating.Hard as Grade, why: 'Đúng ở lần thử thứ hai' };
  if (f.hint) return { grade: Rating.Hard as Grade, why: 'Đúng nhờ gợi ý' };
  if (f.toneSlip) return { grade: Rating.Hard as Grade, why: 'Nhớ âm, nhầm thanh' };
  const usual = f.usualMs && f.usualMs > 0 ? f.usualMs : USUAL_MS_DEFAULT;
  if (f.ms > Math.max(usual * 1.8, usual + 6000)) return { grade: Rating.Hard as Grade, why: 'Đúng nhưng nghĩ lâu' };
  if (f.ms < usual * 0.7 && (f.state ?? 0) === 2) return { grade: Rating.Easy as Grade, why: 'Đúng và nhanh hơn thường lệ' };
  return { grade: Rating.Good as Grade, why: 'Đúng ngay lần đầu' };
}

/** Kept for old callers: the grade for a single try with no history. */
export function gradeFromAnswer(correct: boolean, toneOnly: boolean, ms: number): Grade {
  return autoGrade({ correct, attempts: 1, toneSlip: toneOnly && !correct, ms }).grade;
}

/** Median of a learner's recent correct answer times; null with fewer than 10. */
export function usualAnswerMs(times: number[]): number | null {
  const t = times.filter((x) => x > 300 && x < 120000).sort((a, b) => a - b);
  if (t.length < 10) return null;
  return t[Math.floor(t.length / 2)];
}

/**
 * Rough daily review load after a month at a steady number of new characters a day. At 90% retention a
 * character is seen about five times in its first 30 days (FSRS default parameters), so the load settles
 * near 5x the new count. Shown as "about", never as a promise.
 */
export function reviewLoadEstimate(newPerDay: number): number {
  return Math.round(newPerDay * 5);
}

export const DAILY_NEW_CHOICES = [5, 10, 15, 20] as const;
export const DAILY_NEW_DEFAULT = 10;

export { Rating };
export type { Grade };
