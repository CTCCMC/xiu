// End-to-end check of the data layer against the live Supabase project with two test accounts.
// Run: SUPABASE_URL=... SUPABASE_KEY=... npx tsx scripts/e2e-api.mts
import { createClient } from '@supabase/supabase-js';
import { review } from '../packages/core/src/scheduler';
import { isLucBat } from '../packages/core/src/lucbat';

const url = process.env.SUPABASE_URL!;
const key = process.env.SUPABASE_KEY!;
const PASS = 'XiuTest-2026!';
let failures = 0;
const ok = (cond: unknown, msg: string) => { console.log((cond ? 'ok   ' : 'FAIL ') + msg); if (!cond) failures++; };

async function login(email: string) {
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await sb.auth.signInWithPassword({ email, password: PASS });
  if (error) throw error;
  return { sb, uid: data.user!.id };
}

const A = await login('test-a@getxiu.dev');
const B = await login('test-b@getxiu.dev');

// content readable
const { count } = await A.sb.from('characters').select('*', { count: 'exact', head: true });
ok(count === 371, `characters readable (${count})`);

// review flow
const next = review(null, A.uid, 'char', '考', 3);
ok(!(await A.sb.from('cards').upsert(next)).error, 'A saves a card');
ok(!(await A.sb.from('review_logs').insert({ user_id: A.uid, item_type: 'char', item_id: '考', rating: 3 })).error, 'A logs a review');
const act = await A.sb.rpc('bump_activity', { p_reviews: 1, p_new: 1, p_feed: 0, p_seconds: 10 });
ok(!act.error && act.data?.reviews >= 1, 'A bumps today activity');
const st = await A.sb.rpc('current_streak', { uid: A.uid });
ok(Number(st.data) >= 1, `A streak is ${st.data}`);
const steal = await B.sb.from('cards').select('*').eq('user_id', A.uid);
ok((steal.data ?? []).length === 0, 'B cannot read A cards (RLS)');
const forge = await B.sb.from('cards').insert({ ...next, user_id: A.uid, item_id: '试' });
ok(!!forge.error, 'B cannot write A cards (RLS)');

// posts, likes, points
const l1 = 'Ken ngồi dưới bờ ao', l2 = 'Ông già chống gậy hỏi: bao giờ thi';
const post = await A.sb.from('posts').insert({ author_id: A.uid, hanzi: '考', kind: 'poem', lines: [l1, l2], is_lucbat: isLucBat(l1, l2) }).select().single();
ok(!post.error, 'A posts a poem');
await B.sb.from('review_logs').insert({ user_id: B.uid, item_type: 'char', item_id: '一', rating: 3 });
ok(!(await B.sb.from('post_likes').insert({ post_id: post.data.id, user_id: B.uid })).error, 'B likes A post');
const after = await A.sb.from('posts').select('like_count').eq('id', post.data.id).single();
ok(after.data?.like_count === 1, 'like_count trigger');
const pts = await A.sb.from('points').select('amount').eq('user_id', A.uid);
ok((pts.data ?? []).reduce((s, r) => s + r.amount, 0) >= 1, 'A earned a Sáng tác point');
ok(!(await B.sb.from('comments').insert({ post_id: post.data.id, author_id: B.uid, body: 'Hay quá' })).error, 'B comments');
ok(!(await B.sb.from('post_uses').insert({ post_id: post.data.id, user_id: B.uid, hanzi: '考' })).error, 'B uses A poem (+3)');
const video = await A.sb.from('posts').insert({ author_id: A.uid, kind: 'video', media: [{ url: 'https://example.com/v.mp4', caption: 'Cách viết 考' }] }).select('id').single();
ok(!video.error, 'any learner can post a video');
ok(!!(await A.sb.from('posts').insert({ author_id: A.uid, kind: 'lesson' })).error, 'learner cannot post a lesson kind');
ok(!!(await A.sb.from('posts').insert({ author_id: A.uid, kind: 'text', body: 'ad', class_id: '00000000-0000-0000-0000-000000000000' })).error, 'cannot promote a class you do not own');

// moderation and ranking
ok(!(await B.sb.from('post_downvotes').insert({ post_id: video.data!.id, user_id: B.uid })).error, 'B downvotes video');
ok(!!(await B.sb.from('post_downvotes').insert({ post_id: video.data!.id, user_id: B.uid })).error, 'downvote is one per user');
const dc = await A.sb.from('posts').select('downvote_count, status').eq('id', video.data!.id).single();
ok(dc.data?.downvote_count === 1 && dc.data?.status !== 'hidden', 'one downvote counts but does not hide');
ok(!(await B.sb.from('reports').insert({ reporter: B.uid, target_type: 'post', target_id: video.data!.id, reason: 'user_report' })).error, 'B reports video');
const feed = await B.sb.rpc('feed_posts', { p_limit: 20, p_offset: 0 });
ok(!feed.error && Array.isArray(feed.data) && feed.data.length > 0, 'feed_posts ranks posts');
ok(!!(await A.sb.rpc('set_ai_verdict', { p_secret: 'x', p_post: video.data!.id, p_label: 'learning', p_quality: 1, p_reason: 'x' })).error, 'set_ai_verdict rejects bad secret');

// profile guard
await A.sb.from('profiles').update({ is_admin: true, streak_freezes: 99 }).eq('id', A.uid);
const prof = await A.sb.from('profiles').select('is_admin, streak_freezes').eq('id', A.uid).single();
ok(prof.data?.is_admin === false && prof.data?.streak_freezes !== 99, 'user cannot grant self admin or freezes');

// pairs, nudges, groups
const pair = await A.sb.from('pair_streaks').insert({ user_a: A.uid, user_b: B.uid }).select().single();
ok(!pair.error, 'A invites B to a pair streak');
ok(!(await B.sb.from('pair_streaks').update({ status: 'active' }).eq('id', pair.data.id)).error, 'B accepts');
ok(!(await A.sb.from('nudges').insert({ from_user: A.uid, to_user: B.uid })).error, 'A nudges B');
const dup = await A.sb.from('nudges').insert({ from_user: A.uid, to_user: B.uid });
ok(!!dup.error, 'only one nudge per day');
const g = await A.sb.from('study_groups').insert({ name: 'Test nhóm', owner: A.uid }).select().single();
ok(!g.error, 'A creates group');
await A.sb.from('group_members').insert({ group_id: g.data.id, user_id: A.uid });
ok(!(await B.sb.from('group_members').insert({ group_id: g.data.id, user_id: B.uid })).error, 'B joins group');

// invite reward
const inv = await B.sb.rpc('redeem_invite', { p_code: (await A.sb.from('profiles').select('invite_code').eq('id', A.uid).single()).data!.invite_code });
ok(inv.data === true || (await B.sb.from('profiles').select('referred_by').eq('id', B.uid).single()).data?.referred_by === A.uid, 'B redeems A invite (one-time)');
const pro = await B.sb.rpc('is_pro', { uid: B.uid });
ok(pro.data === true, 'B gets 14 days Pro gift');

// ads and payments are server-only
const ad = await A.sb.rpc('claim_ad_reward', { p_reward: 'new5' });
ok(!!ad.error, 'client cannot claim ad reward directly');
const adSrv = await A.sb.rpc('grant_ad_reward', { p_secret: 'x', p_user: A.uid, p_reward: 'new5', p_ref: 't' });
ok(!!adSrv.error, 'grant_ad_reward rejects bad secret');
const order = await A.sb.rpc('create_pro_order', { p_product: 'pro_month' });
ok(!order.error && order.data.amount_vnd === 249000, 'A creates a Pro web order');
const conf = await A.sb.rpc('confirm_order', { p_secret: 'x', p_order: order.data.id, p_provider_ref: 'r', p_amount: 249000 });
ok(!!conf.error, 'confirm_order rejects bad secret');


// ---------- phase 3 ----------
const daily = await A.sb.rpc('daily_pick');
ok(!daily.error && !!daily.data?.word?.word, 'daily_pick returns a word of the day');
const nl = await A.sb.rpc('quiz_next_weekly');
ok(!nl.error && new Date(nl.data).getTime() > Date.now() - 11 * 60000, 'next weekly live quiz is now or later');
const qj = await A.sb.rpc('quiz_join', { p_practice: true });
ok(!qj.error && !!qj.data?.room, 'A joins a practice quiz room');
const qjB = await B.sb.rpc('quiz_join', { p_practice: true });
ok(qjB.data?.room === qj.data?.room, 'B lands in the same practice room');
ok((await A.sb.from('quiz_questions').select('*').eq('room_id', qj.data.room)).data?.length === 0, 'quiz answers are not readable directly');
const qs = await A.sb.rpc('quiz_state', { p_room: qj.data.room });
ok(qs.data?.phase === 'reveal' || qs.data?.answer === null, 'quiz state never leaks the answer before the reveal');
ok(qs.data?.phase !== 'lobby' || qs.data?.question === null, 'lobby shows no question');
ok(qs.data?.phase !== 'lobby' || (await A.sb.rpc('quiz_answer', { p_room: qj.data.room, p_idx: 0, p_choice: 0 })).data?.error === 'too_late', 'cannot answer before the question opens');
ok(!!(await A.sb.rpc('send_freeze_gift', { p_to: B.uid })).data, 'freeze gift returns a status');
const gifts = await B.sb.from('gifts').select('*').eq('to_user', B.uid);
ok(!gifts.error, 'recipient can read gifts');
ok(!!(await A.sb.rpc('create_cosmetic_order', { p_cosmetic: 'seal-trang' })).error, 'earned-only seal is not for sale');
const co = await A.sb.rpc('create_cosmetic_order', { p_cosmetic: 'seal-ngoc-bich' });
ok(!co.error && co.data?.amount_vnd === 25000, 'A can order a paid seal on the web');
await A.sb.from('profiles').update({ seal_style: 'nien' }).eq('id', A.uid);
ok((await A.sb.from('profiles').select('seal_style').eq('id', A.uid).single()).data?.seal_style !== 'nien', 'cannot equip a seal you do not own');
const sign = await A.sb.from('posts').insert({ author_id: A.uid, kind: 'photo', media: [{ url: 'https://example.com/s.jpg' }], tags: ['饭', '店'], lat: 10.7535, lng: 106.6588, place: 'Chợ Lớn' }).select('id').single();
ok(!sign.error, 'A pins a sign photo on the map');
const mp = await B.sb.rpc('map_posts', { p_s: 10.7, p_w: 106.6, p_n: 10.8, p_e: 106.7 });
ok(!mp.error && mp.data.some((p: { id: string }) => p.id === sign.data!.id), 'map_posts finds the pinned sign');
ok(!!(await A.sb.from('posts').insert({ author_id: A.uid, kind: 'lesson', cards: [] })).error, 'unverified user cannot post a Bài mini');
const voice = await A.sb.from('posts').insert({ author_id: A.uid, kind: 'voice', media: [{ url: 'https://example.com/v.m4a', caption: '你好' }] }).select('id').single();
ok(!(await B.sb.from('post_tone_votes').insert({ post_id: voice.data!.id, user_id: B.uid })).error, 'B votes Chuẩn thanh on a voice post');
ok((await A.sb.from('posts').select('tone_count').eq('id', voice.data!.id).single()).data?.tone_count === 1, 'tone_count increments');
ok(!!(await A.sb.from('post_tone_votes').insert({ post_id: voice.data!.id, user_id: A.uid })).error, 'cannot vote on your own voice post');
ok(!!(await A.sb.rpc('set_media_ai', { p_secret: 'x', p_post: sign.data!.id, p_media: [], p_tags: [] })).error, 'set_media_ai rejects bad secret');
const cm = await A.sb.rpc('claim_milestones');
ok(!cm.error && Array.isArray(cm.data), 'claim_milestones runs');
const wr = await A.sb.rpc('my_wrapped', { p_from: '2026-12-01', p_to: '2026-12-31' });
if (wr.error?.code === 'PGRST202') console.log('skip my_wrapped (migration 0008c not applied yet)');
else ok(!wr.error && typeof wr.data?.reviews === 'number', 'my_wrapped returns a recap');

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
