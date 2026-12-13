'use client';
import type { CardRow, Character, Grade, ItemType, Post, Word } from '@xiu/core';
import { DAILY_NEW_DEFAULT, FREE_NEW_PER_DAY, review as fsrsReview, usualAnswerMs } from '@xiu/core';
import { supabase, vnToday } from './supabase';

let charCache: Character[] | null = null;
let wordCache: Word[] | null = null;

export async function allCharacters(): Promise<Character[]> {
  if (charCache) return charCache;
  const { data, error } = await supabase().from('characters').select('*').order('ord');
  if (error) throw error;
  charCache = data as Character[];
  return charCache;
}

export async function charMap(): Promise<Map<string, Character>> {
  return new Map((await allCharacters()).map((c) => [c.hanzi, c]));
}

export async function allWords(): Promise<Word[]> {
  if (wordCache) return wordCache;
  const { data, error } = await supabase().from('words').select('*');
  if (error) throw error;
  wordCache = data as Word[];
  return wordCache;
}

export async function wordsFor(hanzi: string): Promise<Word[]> {
  return (await allWords()).filter((w) => w.word.includes(hanzi)).sort((a, b) => a.word.length - b.word.length).slice(0, 5);
}

export async function myCards(uid: string): Promise<CardRow[]> {
  const { data, error } = await supabase().from('cards').select('*').eq('user_id', uid);
  if (error) throw error;
  return data as CardRow[];
}

export async function dueCards(uid: string, limit = 50): Promise<CardRow[]> {
  const { data, error } = await supabase().from('cards').select('*').eq('user_id', uid)
    .lte('due', new Date().toISOString()).order('due').limit(limit);
  if (error) throw error;
  return data as CardRow[];
}

export async function newLearnedToday(uid: string): Promise<number> {
  const { data } = await supabase().from('daily_activity').select('new_items').eq('user_id', uid).eq('day', vnToday()).maybeSingle();
  return data?.new_items ?? 0;
}

export async function adUnlocksToday(uid: string): Promise<number> {
  const { count } = await supabase().from('ad_rewards').select('*', { count: 'exact', head: true })
    .eq('user_id', uid).eq('day', vnToday()).eq('reward', 'new5');
  return count ?? 0;
}

/** How many new characters the learner may still start today. Free: 5 + 5 per rewarded ad. Pro: 30. */
/** The learner's own daily goal for new characters (profiles.daily_new); 10 when not set. */
export async function dailyNewGoal(uid: string): Promise<number> {
  const { data } = await supabase().from('profiles').select('daily_new').eq('id', uid).maybeSingle();
  const n = (data as { daily_new?: number } | null)?.daily_new;
  return typeof n === 'number' && n > 0 ? n : DAILY_NEW_DEFAULT;
}

export async function setDailyNew(uid: string, n: number) {
  const { error } = await supabase().from('profiles').update({ daily_new: n }).eq('id', uid);
  if (error) throw error;
}

/**
 * New characters left today. Pro: the learner's own goal. Free: the goal, never above the free cap
 * (plus ad unlocks).
 */
export async function newAllowance(uid: string, isPro: boolean): Promise<number> {
  const [learned, goal] = await Promise.all([newLearnedToday(uid), dailyNewGoal(uid)]);
  if (isPro) return Math.max(0, goal - learned);
  const ads = await adUnlocksToday(uid);
  return Math.max(0, Math.min(goal, FREE_NEW_PER_DAY) + ads * 5 - learned);
}

/** The learner's median time for a correct answer in one review mode, from their last 200 of them. */
export async function usualMs(uid: string, mode: string): Promise<number | null> {
  const { data } = await supabase().from('review_logs').select('duration_ms').eq('user_id', uid).eq('mode', mode).eq('correct', true)
    .not('duration_ms', 'is', null).order('reviewed_at', { ascending: false }).limit(200);
  return usualAnswerMs(((data ?? []) as { duration_ms: number }[]).map((r) => r.duration_ms));
}

/** Next characters in syllabus order the learner has not started. Free users stay in HSK 1. */
export async function nextNewChars(uid: string, n: number, isPro: boolean): Promise<Character[]> {
  const [chars, cards] = await Promise.all([allCharacters(), myCards(uid)]);
  const started = new Set(cards.filter((c) => c.item_type === 'char').map((c) => c.item_id));
  return chars.filter((c) => !started.has(c.hanzi) && (isPro || c.level === 1)).slice(0, n);
}

export async function gradeItem(uid: string, itemType: ItemType, itemId: string, grade: Grade, opts: { mode?: string; answer?: string; correct?: boolean; ms?: number; isNew?: boolean } = {}) {
  const sb = supabase();
  const { data: existing } = await sb.from('cards').select('*').eq('user_id', uid).eq('item_type', itemType).eq('item_id', itemId).maybeSingle();
  const next = fsrsReview(existing as CardRow | null, uid, itemType, itemId, grade);
  const up = await sb.from('cards').upsert(next);
  if (up.error) throw up.error;
  await sb.from('review_logs').insert({ user_id: uid, item_type: itemType, item_id: itemId, rating: grade, mode: opts.mode ?? null, answer: opts.answer ?? null, correct: opts.correct ?? null, duration_ms: opts.ms ?? null });
  await sb.rpc('bump_activity', { p_reviews: existing ? 1 : 0, p_new: existing ? 0 : 1, p_feed: 0, p_seconds: Math.round((opts.ms ?? 0) / 1000) });
  return next;
}

export async function bumpFeed(n = 1) {
  await supabase().rpc('bump_activity', { p_reviews: 0, p_new: 0, p_feed: n, p_seconds: 0 });
}

// ---------- posts ----------
const POST_SELECT = '*, author:profiles!posts_author_id_fkey(handle, display_name, seal_char)';

export async function postsFor(hanzi?: string, limit = 20): Promise<Post[]> {
  let q = supabase().from('posts').select(POST_SELECT).eq('status', 'visible').order('like_count', { ascending: false }).limit(limit);
  if (hanzi) q = q.eq('hanzi', hanzi);
  const { data, error } = await q;
  if (error) throw error;
  return data as unknown as Post[];
}

export async function recentPosts(limit = 30): Promise<Post[]> {
  const { data, error } = await supabase().from('posts').select(POST_SELECT).eq('status', 'visible').order('created_at', { ascending: false }).limit(limit);
  if (error) throw error;
  return data as unknown as Post[];
}

/** Ranked feed (see feed_posts in Postgres) with authors and class promo info attached. */
export async function feedPosts(limit = 30): Promise<Post[]> {
  const sb = supabase();
  const { data, error } = await sb.rpc('feed_posts', { p_limit: limit, p_offset: 0 });
  if (error) throw error;
  const posts = (data ?? []) as Post[];
  const authorIds = [...new Set(posts.map((p) => p.author_id))];
  const classIds = [...new Set(posts.map((p) => p.class_id).filter(Boolean))] as string[];
  const [{ data: authors }, { data: classes }] = await Promise.all([
    sb.from('profiles').select('id, handle, display_name, seal_char').in('id', authorIds.length ? authorIds : ['00000000-0000-0000-0000-000000000000']),
    classIds.length ? sb.from('classes').select('id, slug, title').in('id', classIds) : Promise.resolve({ data: [] as { id: string; slug: string; title: string }[] }),
  ]);
  const am = new Map((authors ?? []).map((a: { id: string }) => [a.id, a]));
  const cm = new Map((classes ?? []).map((c: { id: string; slug: string; title: string }) => [c.id, c]));
  return posts.map((p) => ({ ...p, author: am.get(p.author_id) as Post['author'], promo: p.class_id ? (cm.get(p.class_id) ?? null) : null }));
}

export async function myDownvotes(uid: string, postIds: string[]): Promise<Set<string>> {
  if (!postIds.length) return new Set();
  const { data } = await supabase().from('post_downvotes').select('post_id').eq('user_id', uid).in('post_id', postIds);
  return new Set((data ?? []).map((r: { post_id: string }) => r.post_id));
}

export async function toggleDownvote(uid: string, postId: string, down: boolean) {
  const sb = supabase();
  if (down) await sb.from('post_downvotes').delete().eq('post_id', postId).eq('user_id', uid);
  else await sb.from('post_downvotes').insert({ post_id: postId, user_id: uid });
}

/** Uploads a photo, video or voice file to the user's folder and returns its public URL. */
export async function uploadMedia(uid: string, body: Blob | ArrayBuffer, contentType: string, ext: string): Promise<string> {
  const path = `${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const up = await supabase().storage.from('post-media').upload(path, body, { contentType });
  if (up.error) throw up.error;
  return supabase().storage.from('post-media').getPublicUrl(path).data.publicUrl;
}

export async function getPost(id: string): Promise<Post | null> {
  const { data } = await supabase().from('posts').select(POST_SELECT).eq('id', id).maybeSingle();
  return data as unknown as Post | null;
}

export async function myLikes(uid: string, postIds: string[]): Promise<Set<string>> {
  if (!postIds.length) return new Set();
  const { data } = await supabase().from('post_likes').select('post_id').eq('user_id', uid).in('post_id', postIds);
  return new Set((data ?? []).map((r: { post_id: string }) => r.post_id));
}

export async function toggleLike(uid: string, postId: string, liked: boolean) {
  const sb = supabase();
  if (liked) await sb.from('post_likes').delete().eq('post_id', postId).eq('user_id', uid);
  else await sb.from('post_likes').insert({ post_id: postId, user_id: uid });
}

export async function usePost(uid: string, post: Post) {
  if (!post.hanzi) return;
  const sb = supabase();
  await sb.from('post_uses').delete().eq('user_id', uid).eq('hanzi', post.hanzi);
  await sb.from('post_uses').insert({ user_id: uid, post_id: post.id, hanzi: post.hanzi });
}

export async function myMnemonic(uid: string, hanzi: string): Promise<Post | null> {
  const { data } = await supabase().from('post_uses').select('post_id').eq('user_id', uid).eq('hanzi', hanzi).maybeSingle();
  if (data?.post_id) return getPost(data.post_id);
  const { data: ch } = await supabase().from('characters').select('default_post_id').eq('hanzi', hanzi).maybeSingle();
  if (ch?.default_post_id) return getPost(ch.default_post_id);
  const top = await postsFor(hanzi, 1);
  return top[0] ?? null;
}

export async function comments(postId: string) {
  const { data } = await supabase().from('comments').select('*, author:profiles!comments_author_id_fkey(handle, display_name, seal_char)')
    .eq('post_id', postId).eq('status', 'visible').order('created_at');
  return (data ?? []) as { id: string; body: string; created_at: string; author: { handle: string; display_name: string; seal_char: string } }[];
}

export async function report(uid: string, targetType: 'post' | 'comment' | 'class' | 'profile', targetId: string, reason: string) {
  return supabase().from('reports').insert({ reporter: uid, target_type: targetType, target_id: targetId, reason });
}

/** Asks the server to AI-check a new post (labels it learning / social / offtopic / spam / unsafe). */
export async function requestModeration(postId: string, origin = '') {
  const { data } = await supabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) return;
  try {
    await fetch(`${origin}/api/moderate`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ postId }) });
  } catch { /* moderation retried by the admin queue */ }
}

/** The learner's own people, by initial. Empty when they kept Xiu's folk characters. */
export async function myCast(uid: string): Promise<Record<string, string>> {
  const { data } = await supabase().from('user_cast').select('initial, person').eq('user_id', uid);
  return Object.fromEntries((data ?? []).map((r: { initial: string; person: string }) => [r.initial, r.person]));
}

/** Put the learner's own person on an initial, or give it back to the folk character (person = null). */
export async function setOwnPerson(uid: string, initial: string, person: string | null) {
  const p = person?.trim();
  if (!p) {
    const { error } = await supabase().from('user_cast').delete().eq('user_id', uid).eq('initial', initial);
    if (error) throw error;
    return;
  }
  const { error } = await supabase().from('user_cast')
    .upsert({ user_id: uid, initial, person: p.slice(0, 40), updated_at: new Date().toISOString() });
  if (error) throw error;
}

export async function markIntroDone(uid: string) {
  await supabase().from('profiles').update({ intro_done_at: new Date().toISOString() }).eq('id', uid);
}
