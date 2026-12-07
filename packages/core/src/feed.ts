// Builds the vertical feed: the scheduler decides what comes next, the feed decides how it looks.
import type { Character, CardRow, DailyPick, Post } from './types';

export type FeedCard =
  | { type: 'new'; char: Character }
  | { type: 'tone'; char: Character }
  | { type: 'review'; card: CardRow; char?: Character }
  | { type: 'post'; post: Post }
  | { type: 'read'; id: string }
  | { type: 'friend'; text: string; seal: string }
  | { type: 'sponsor'; id: string }
  | { type: 'creator'; post: Post }
  | { type: 'paywall'; reason: 'daily_limit' | 'level' }
  | { type: 'wotd'; word: NonNullable<DailyPick['word']> }
  | { type: 'best'; post: Post }
  | { type: 'live'; startsAt: string };

export interface FeedInput {
  due: CardRow[];
  newChars: Character[];
  posts: Post[];
  creatorPosts: Post[];
  friendEvents: { text: string; seal: string }[];
  charByHanzi: Map<string, Character>;
  isPro: boolean;
  newLeftToday: number;
  daysSinceInstall: number;
  daily?: { word: DailyPick['word']; best: Post | null } | null;
  liveStartsAt?: string | null;
}

export const FREE_NEW_PER_DAY = 5;
export const SPONSOR_EVERY = 9;

/**
 * Rules from the spec: reviews first (memory), new characters each followed by a tone check, a community
 * post after every new character when available, social and reading cards spaced out, a sponsored card at most
 * every 9 cards for free users after day 3, and a paywall card when the free daily limit is used up.
 */
export function buildFeed(i: FeedInput): FeedCard[] {
  const out: FeedCard[] = [];
  if (i.daily?.word) out.push({ type: 'wotd', word: i.daily.word });
  const reviews = i.due.slice(0, 20).map((card) => ({ type: 'review' as const, card, char: i.charByHanzi.get(card.item_id) }));
  const news = i.newChars.slice(0, i.isPro ? 10 : Math.max(0, i.newLeftToday));
  const posts = [...i.posts];
  const creators = [...i.creatorPosts];
  const friends = [...i.friendEvents];

  let r = 0;
  for (const ch of news) {
    // two reviews before each new character keeps memory work ahead of new input
    for (let k = 0; k < 2 && r < reviews.length; k++) out.push(reviews[r++]);
    out.push({ type: 'new', char: ch });
    out.push({ type: 'tone', char: ch });
    const p = posts.findIndex((x) => x.hanzi === ch.hanzi);
    if (p >= 0) out.push({ type: 'post', post: posts.splice(p, 1)[0] });
    if (friends.length && out.length % 7 === 0) out.push({ type: 'friend', ...friends.shift()! });
  }
  while (r < reviews.length) out.push(reviews[r++]);
  if (posts.length) out.push({ type: 'post', post: posts.shift()! });
  if (creators.length) out.push({ type: 'creator', post: creators.shift()! });
  if (i.daily?.best) out.push({ type: 'best', post: i.daily.best });
  out.push({ type: 'read', id: 'tet-nha-toi' });
  if (i.liveStartsAt) {
    const h = (new Date(i.liveStartsAt).getTime() - Date.now()) / 3600000;
    if (h < 24 && h > -0.2) out.splice(Math.min(3, out.length), 0, { type: 'live', startsAt: i.liveStartsAt });
  }
  if (friends.length) out.push({ type: 'friend', ...friends.shift()! });
  while (posts.length && out.length < 40) out.push({ type: 'post', post: posts.shift()! });

  if (!i.isPro && i.daysSinceInstall >= 3) {
    for (let k = SPONSOR_EVERY; k < out.length; k += SPONSOR_EVERY + 1) out.splice(k, 0, { type: 'sponsor', id: 'du-hoc' });
  }
  if (!i.isPro && i.newLeftToday <= 0) out.push({ type: 'paywall', reason: 'daily_limit' });
  return out;
}
