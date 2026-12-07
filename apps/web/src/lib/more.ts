'use client';
// Phase 3 data helpers: live quiz, sign map, gifts, cosmetics, chest, Wrapped, daily picks, tone votes, tags.
// Shared as-is with the mobile app (copied by scripts/sync-mobile.sh).
import type { DailyPick, Post } from '@xiu/core';
import { supabase, WEB_ORIGIN } from './supabase';
import { charMap, myCards, newAllowance } from './data';

// ---------- daily ----------
export async function dailyPick(): Promise<{ word: DailyPick['word']; best: Post | null }> {
  const { data } = await supabase().rpc('daily_pick');
  const d = data as DailyPick | null;
  let best: Post | null = null;
  if (d?.best_post_id) {
    const { data: p } = await supabase().from('posts').select('*, author:profiles!posts_author_id_fkey(handle, display_name, seal_char)').eq('id', d.best_post_id).maybeSingle();
    best = (p as Post) ?? null;
  }
  return { word: d?.word ?? null, best };
}

export async function nextLive(): Promise<string | null> {
  const { data } = await supabase().rpc('quiz_next_weekly');
  return (data as string) ?? null;
}

// ---------- Phòng thi Live ----------
export interface QuizState {
  room: string; kind: 'weekly' | 'practice'; starts_at: string; now: string; count: number; players: number;
  phase: 'lobby' | 'question' | 'reveal' | 'done'; idx: number;
  question: { hanzi: string; qtype: string; prompt: string; options: string[] } | null;
  answer: number | null; my_choice: number | null; my_points: number | null;
  me: { score: number; correct: number; rank: number } | null;
  board: { user_id: string; score: number; correct: number; display_name: string; seal_char: string; seal_style: string }[];
}
export async function quizJoin(practice: boolean): Promise<{ room?: string; error?: 'not_open' | 'closed'; starts_at?: string }> {
  const { data, error } = await supabase().rpc('quiz_join', { p_practice: practice });
  if (error) throw error;
  return data as { room?: string; error?: 'not_open' | 'closed'; starts_at?: string };
}
export async function quizState(room: string): Promise<QuizState | null> {
  const { data } = await supabase().rpc('quiz_state', { p_room: room });
  return data as QuizState | null;
}
export async function quizAnswer(room: string, idx: number, choice: number) {
  const { data } = await supabase().rpc('quiz_answer', { p_room: room, p_idx: idx, p_choice: choice });
  return data as { ok?: boolean; error?: string };
}
/** Seconds left in the current phase, using the server clock offset. */
export function quizClock(s: QuizState, offsetMs: number) {
  const el = (Date.now() + offsetMs - new Date(s.starts_at).getTime()) / 1000;
  if (el < 0) return { left: -el, total: 0 };
  const inQ = el - Math.max(0, s.idx) * 20;
  return s.phase === 'question' ? { left: Math.max(0, 15 - inQ), total: 15 } : { left: Math.max(0, 20 - inQ), total: 5 };
}

// ---------- Bản đồ chữ ----------
export async function mapPosts(box: { s: number; w: number; n: number; e: number }): Promise<Post[]> {
  const { data } = await supabase().rpc('map_posts', { p_s: box.s, p_w: box.w, p_n: box.n, p_e: box.e, p_limit: 300 });
  return (data as Post[]) ?? [];
}
export const MAP_PLACES = [
  { name: 'Chợ Lớn, TP.HCM', lat: 10.7535, lng: 106.6588, zoom: 15 },
  { name: 'Phố cổ Hà Nội', lat: 21.0341, lng: 105.8508, zoom: 15 },
  { name: 'Móng Cái', lat: 21.5247, lng: 107.9665, zoom: 14 },
  { name: 'Hội An', lat: 15.8775, lng: 108.3283, zoom: 15 },
  { name: 'Cả nước', lat: 16.2, lng: 106.3, zoom: 5 },
];

// ---------- tags and "Ôn" ----------
/** Han characters in a string, unique, in order (max 20). */
export function hanziIn(text: string): string[] {
  return [...new Set([...text].filter((ch) => /\p{Script=Han}/u.test(ch)))].slice(0, 20);
}
/** Adds tagged characters to the learner's reviews (respecting the free daily limit). Returns how many were added. */
export async function addTagsToReviews(uid: string, isPro: boolean, tags: string[]): Promise<{ added: number; skipped: number }> {
  const [m, cards, allow] = await Promise.all([charMap(), myCards(uid), newAllowance(uid, isPro)]);
  const have = new Set(cards.filter((c) => c.item_type === 'char').map((c) => c.item_id));
  const fresh = tags.filter((h) => m.has(h) && !have.has(h));
  const take = fresh.slice(0, allow);
  if (take.length) {
    await supabase().from('cards').insert(take.map((h) => ({ user_id: uid, item_type: 'char', item_id: h, due: new Date().toISOString() })));
    await supabase().rpc('bump_activity', { p_reviews: 0, p_new: take.length, p_feed: 0, p_seconds: 0 });
  }
  return { added: take.length, skipped: fresh.length - take.length };
}

// ---------- Chuẩn thanh ----------
export async function myToneVotes(uid: string, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const { data } = await supabase().from('post_tone_votes').select('post_id').eq('user_id', uid).in('post_id', ids);
  return new Set((data ?? []).map((r) => r.post_id as string));
}
export async function toggleToneVote(uid: string, postId: string, on: boolean) {
  if (on) await supabase().from('post_tone_votes').delete().eq('post_id', postId).eq('user_id', uid);
  else await supabase().from('post_tone_votes').insert({ post_id: postId, user_id: uid });
}

// ---------- cosmetics and gifts ----------
export interface Cosmetic { id: string; kind: 'seal' | 'theme' | 'frame'; name: string; price_vnd: number | null; earned_by: string | null }
export const EARN_LABEL: Record<string, string> = {
  streak7: 'Chuỗi 7 ngày', streak30: 'Chuỗi 30 ngày', streak100: 'Chuỗi 100 ngày', streak365: 'Chuỗi 365 ngày',
  pair7: 'Chuỗi đôi 7 ngày', pair30: 'Chuỗi đôi 30 ngày', group_chest: 'Mở Rương Thư phòng', hsk8: 'Đạt HSK 8',
};
export async function cosmetics(uid: string): Promise<{ all: Cosmetic[]; owned: Set<string> }> {
  const [{ data: all }, { data: own }] = await Promise.all([
    supabase().from('cosmetics').select('*').order('kind'),
    supabase().from('owned_cosmetics').select('cosmetic_id').eq('user_id', uid),
  ]);
  return { all: (all as Cosmetic[]) ?? [], owned: new Set((own ?? []).map((r) => r.cosmetic_id as string)) };
}
export async function equip(uid: string, c: Cosmetic) {
  const short = c.id.replace(/^(seal|theme|frame)-/, '');
  const field = c.kind === 'seal' ? 'seal_style' : c.kind;
  await supabase().from('profiles').update({ [field]: short }).eq('id', uid);
}
export async function claimMilestones(): Promise<string[]> {
  const { data } = await supabase().rpc('claim_milestones');
  return (data as string[]) ?? [];
}
export interface Friend { id: string; display_name: string; handle: string; seal_char: string }
/** People you can gift: follows both ways, pair streak partners and Thư phòng members. */
export async function friends(uid: string): Promise<Friend[]> {
  const sb = supabase();
  const [f1, f2, pairs, groups] = await Promise.all([
    sb.from('follows').select('followee').eq('follower', uid),
    sb.from('follows').select('follower').eq('followee', uid),
    sb.from('pair_streaks').select('user_a, user_b').or(`user_a.eq.${uid},user_b.eq.${uid}`),
    sb.from('group_members').select('group_id').eq('user_id', uid),
  ]);
  const ids = new Set<string>();
  f1.data?.forEach((r) => ids.add(r.followee)); f2.data?.forEach((r) => ids.add(r.follower));
  pairs.data?.forEach((r) => ids.add(r.user_a === uid ? r.user_b : r.user_a));
  const gids = (groups.data ?? []).map((g) => g.group_id);
  if (gids.length) (await sb.from('group_members').select('user_id').in('group_id', gids)).data?.forEach((r) => ids.add(r.user_id));
  ids.delete(uid);
  if (!ids.size) return [];
  const { data } = await sb.from('profiles').select('id, display_name, handle, seal_char').in('id', [...ids]);
  return (data as Friend[]) ?? [];
}
export async function sendFreeze(to: string, note?: string): Promise<string> {
  const { data, error } = await supabase().rpc('send_freeze_gift', { p_to: to, p_note: note ?? null });
  if (error) throw error;
  return data as string;
}
export const GIFT_ERR: Record<string, string> = {
  not_friends: 'Chỉ tặng được cho bạn bè (theo dõi nhau, chuỗi đôi hoặc cùng Thư phòng).',
  weekly_limit: 'Mỗi tuần chỉ tặng một người một lần.',
  no_freeze: 'Bạn chưa có băng giữ chuỗi để tặng.',
  invalid: 'Không tặng được.',
};
export interface Gift { id: string; from_user: string; to_user: string; kind: 'freeze' | 'cosmetic'; cosmetic_id: string | null; note: string | null; seen_at: string | null; created_at: string; from?: { display_name: string; seal_char: string } }
export async function myGifts(uid: string): Promise<Gift[]> {
  const { data } = await supabase().from('gifts').select('*, from:profiles!gifts_from_user_fkey(display_name, seal_char)').eq('to_user', uid).order('created_at', { ascending: false }).limit(30);
  return (data as Gift[]) ?? [];
}
export async function markGiftsSeen() { await supabase().rpc('mark_gifts_seen'); }

// ---------- Thư phòng chest ----------
export async function groupProgress(groupId: string): Promise<{ cards: number; goal: number; opened: boolean } | null> {
  const { data } = await supabase().rpc('group_week_progress', { p_group: groupId });
  return data as { cards: number; goal: number; opened: boolean } | null;
}
export async function openChest(groupId: string): Promise<string> {
  const { data } = await supabase().rpc('open_group_chest', { p_group: groupId });
  return data as string;
}

// ---------- Wrapped ----------
export interface Wrapped {
  from: string; to: string; days_active: number; best_streak: number; reviews: number; new_items: number; minutes: number;
  chars_known: number; top_chars: string[]; hardest: string | null; accuracy: number | null; posts: number; likes_received: number;
  best_post: { id: string; hanzi: string | null; lines: string[] | null; body: string | null; likes: number } | null;
  points: number; top_percent: number | null;
}
export function wrappedRange(kind: 'month' | 'year', ref = new Date()): { from: string; to: string; label: string } {
  const vn = new Date(ref.getTime() + 7 * 3600000);
  const y = vn.getUTCFullYear(), m = vn.getUTCMonth();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  if (kind === 'year') return { from: `${y}-01-01`, to: `${y}-12-31`, label: `Năm ${y}` };
  return { from: iso(new Date(Date.UTC(y, m, 1))), to: iso(new Date(Date.UTC(y, m + 1, 0))), label: `Tháng ${m + 1}/${y}` };
}
export async function myWrapped(from: string, to: string): Promise<Wrapped | null> {
  const { data, error } = await supabase().rpc('my_wrapped', { p_from: from, p_to: to });
  if (error) throw error;
  return data as Wrapped | null;
}

// ---------- exam date ----------
export async function setExamDate(uid: string, date: string | null) {
  await supabase().from('profiles').update({ exam_date: date }).eq('id', uid);
}

export interface Story { bg: string; fg: string; kicker: string; big: string; line: string; han?: boolean }

export function storiesFor(w: Wrapped, label: string, name: string): Story[] {
  const s: Story[] = [
    { bg: '#1F1A16', fg: '#F6F1E7', kicker: `Xiu Wrapped · ${label}`, big: '秀', line: `${name} ơi, xem lại hành trình chữ Hán của bạn nhé.`, han: true },
    { bg: '#B8372B', fg: '#FFF6EE', kicker: 'Bạn đã học', big: String(w.days_active), line: `ngày. Chuỗi dài nhất ${w.best_streak} ngày liền.` },
    { bg: '#F6F1E7', fg: '#1F1A16', kicker: 'Bạn đã ôn', big: w.reviews.toLocaleString('vi-VN'), line: `lượt, thêm ${w.new_items} mục mới, mất khoảng ${w.minutes} phút.${w.accuracy != null ? ` Nhớ đúng ${w.accuracy}%.` : ''}` },
  ];
  if (w.top_chars.length) s.push({ bg: '#2F7D6D', fg: '#F6F1E7', kicker: 'Chữ bạn gặp nhiều nhất', big: w.top_chars.join(''), line: w.hardest ? `Chữ làm khó bạn nhất: ${w.hardest}. Lần sau gặp lại sẽ dễ hơn.` : 'Đã quen mặt lắm rồi.', han: true });
  s.push({ bg: '#E7B651', fg: '#1F1A16', kicker: 'Tổng số chữ đã biết', big: String(w.chars_known), line: w.top_percent ? `Bạn nằm trong top ${w.top_percent}% người chăm ôn nhất Xiu.` : 'Mỗi ngày một chút là thành nhiều.' });
  if (w.posts || w.likes_received) s.push({ bg: '#3A3129', fg: '#F6F1E7', kicker: 'Câu nhớ của bạn', big: `♥ ${w.likes_received}`, line: w.best_post?.lines?.length ? `“${w.best_post.lines.join(' / ')}”` : `${w.posts} bài đăng, ${w.likes_received} lượt thích.` });
  s.push({ bg: '#1F1A16', fg: '#F6F1E7', kicker: 'Hẹn gặp lại', big: `+${w.points}`, line: 'điểm Bảng vàng. Rủ bạn cùng học trên Xiu: getxiu.com' });
  return s;
}


// ---------- seal colours ----------
const SEAL_BG: Record<string, string> = {
  'son-do': '#B8372B', 'ngoc-bich': '#2F7D6D', 'dong-co': '#8A6A3B', 'trang-nguyen': '#7A1F2B', trang: '#3C4A78', nien: '#1F1A16', tuan: '#C75B2A', doi: '#9B2D5A',
};
export const sealBg = (style?: string | null) => SEAL_BG[style ?? 'son-do'] ?? '#B8372B';


// ---------- nudges ----------
/** Sends a nudge (one per person per day) and asks the server to push it. */
export async function nudge(from: string, to: string, context: 'pair' | 'group' = 'pair'): Promise<boolean> {
  const { error } = await supabase().from('nudges').insert({ from_user: from, to_user: to, context });
  if (error) return false;
  const { data } = await supabase().auth.getSession();
  fetch(`${WEB_ORIGIN}/api/push/nudge`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` }, body: JSON.stringify({ to }) }).catch(() => {});
  return true;
}

// ---------- AI media: subtitles and text in photos ----------
/** Asks the server to add subtitles (video) or tappable text boxes (photo). Runs in the background. */
export async function requestMediaAI(postId: string) {
  const { data } = await supabase().auth.getSession();
  fetch(`${WEB_ORIGIN}/api/media`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` }, body: JSON.stringify({ postId }) }).catch(() => {});
}
export interface Sub { s: number; e: number; zh: string; py: string; vi: string }
export interface OcrBox { zh: string; py: string; vi: string; x: number; y: number; w: number; h: number }
export const subAt = (subs: Sub[] | undefined, t: number) => subs?.find((x) => t >= x.s && t <= x.e + 0.2) ?? null;
