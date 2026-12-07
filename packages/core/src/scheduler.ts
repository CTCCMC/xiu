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

/** Map an answer outcome to a suggested grade when the learner types an answer. */
export function gradeFromAnswer(correct: boolean, toneOnly: boolean, ms: number): Grade {
  if (!correct) return (toneOnly ? Rating.Hard : Rating.Again) as Grade;
  if (ms < 4000) return Rating.Easy as Grade;
  return Rating.Good as Grade;
}

export { Rating };
export type { Grade };
