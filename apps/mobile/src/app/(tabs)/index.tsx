import type { CardRow, Character, FeedCard, Post } from '@xiu/core';
import { buildFeed, pinyinMatches } from '@xiu/core';
import { Link, router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Share, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { showRewarded } from '@/lib/ads';
import { useAuth } from '@/lib/auth';
import { bumpFeed, charMap, dueCards, feedPosts, gradeItem, myDownvotes, myLikes, newAllowance, nextNewChars, report, toggleDownvote, toggleLike } from '@/lib/data';
import { PostMedia } from '@/ui/media';
import { ToneVote } from '@/ui/extras';
import { dailyPick, nextLive } from '@/lib/more';
import { WEB_ORIGIN } from '@/lib/supabase';
import { speak } from '@/lib/speech';
import { C } from '@/lib/theme';
import { Btn, Chip, Flame, InkBlot, Stamp, StrokeChar, T, tap, useShake } from '@/ui';

export default function FeedScreen() {
  const { session, isPro, streak } = useAuth();
  const uid = session?.user.id;
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pageH = height - insets.bottom - 84; // native tab bar
  const [cards, setCards] = useState<FeedCard[] | null>(null);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [down, setDown] = useState<Set<string>>(new Set());
  const [index, setIndex] = useState(0);
  const seen = useRef(new Set<number>());

  const load = useCallback(async () => {
    if (!uid) return;
    const [m, due, allow, posts, daily, live] = await Promise.all([charMap(), dueCards(uid, 20), newAllowance(uid, isPro), feedPosts(40), dailyPick().catch(() => null), nextLive().catch(() => null)]);
    const news = await nextNewChars(uid, Math.max(allow, 0), isPro);
    const created = new Date(session!.user.created_at).getTime();
    setCards([...buildFeed({
      due: due.filter((d) => d.item_type === 'char'), newChars: news,
      posts: posts.filter((p) => !p.class_id), creatorPosts: posts.filter((p) => !!p.class_id),
      friendEvents: [], charByHanzi: m, isPro, newLeftToday: allow, daysSinceInstall: (Date.now() - created) / 86400000, daily, liveStartsAt: live,
    })]);
    setLiked(await myLikes(uid, posts.map((p) => p.id)));
    setDown(await myDownvotes(uid, posts.map((p) => p.id)));
  }, [uid, isPro, session]);

  useEffect(() => { load(); }, [load]);

  const onViewable = useRef(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    const i = viewableItems[0]?.index;
    if (i == null) return;
    setIndex(i);
    if (!seen.current.has(i)) { seen.current.add(i); bumpFeed(1); }
  }).current;

  if (!cards) return <View style={{ flex: 1, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C.seal} /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <FlatList
        data={[...cards, { type: 'end' } as unknown as FeedCard]}
        keyExtractor={(_, i) => String(i)}
        renderItem={({ item, index: i }) => <View style={{ height: pageH }}><CardView c={item} uid={uid!} liked={liked} setLiked={setLiked} down={down} setDown={setDown} reload={load} active={i === index} /></View>}
        extraData={index}
        pagingEnabled
        snapToInterval={pageH}
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 70 }}
        windowSize={3}
        initialNumToRender={2}
        getItemLayout={(_, i) => ({ length: pageH, offset: pageH * i, index: i })}
      />
      <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 6, left: 14, right: 14 }}>
        <View style={{ flexDirection: 'row', gap: 3 }}>
          {cards.slice(0, 12).map((_, i) => <View key={i} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i <= index ? C.seal : 'rgba(31,26,22,.15)' }} />)}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
          <Pressable onPress={() => router.push('/chuoi')} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: 10, borderRadius: 999, backgroundColor: 'rgba(31,26,22,.08)' }}>
            <Flame size={16} /><Text style={{ fontWeight: '700', color: C.ink }}>{streak} ngày</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function CardView({ c, uid, liked, setLiked, down, setDown, reload, active }: { c: FeedCard | { type: 'end' }; uid: string; liked: Set<string>; setLiked: (s: Set<string>) => void; down: Set<string>; setDown: (s: Set<string>) => void; reload: () => void; active: boolean }) {
  switch (c.type) {
    case 'new': return <NewChar ch={c.char} uid={uid} />;
    case 'tone': return <ToneQuiz ch={c.char} />;
    case 'review': return c.char ? <ReviewCard card={c.card} ch={c.char} uid={uid} /> : null;
    case 'post': case 'creator': return <PostCard post={c.post} uid={uid} liked={liked} setLiked={setLiked} down={down} setDown={setDown} active={active} />;
    case 'read': return <ReadCard />;
    case 'sponsor': return <Sponsor />;
    case 'paywall': return <Paywall uid={uid} reload={reload} />;
    case 'best': return <View style={{ flex: 1 }}><View style={{ position: 'absolute', top: 50, right: 16, zIndex: 3 }}><Chip text="Câu nhớ hay nhất hôm qua" /></View><PostCard post={c.post} uid={uid} liked={liked} setLiked={setLiked} down={down} setDown={setDown} active={active} /></View>;
    case 'wotd': return (
      <View style={{ flex: 1, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 30 }}>
        <Chip text="Từ của ngày" />
        <Text style={{ fontSize: 88, color: C.paper, fontFamily: 'serif' }}>{c.word.word}</Text>
        <Text style={{ fontSize: 26, color: C.paper, fontWeight: '700' }}>{c.word.pinyin}</Text>
        <Text style={{ fontSize: 17, color: '#cbbfaf', textAlign: 'center' }}>{c.word.hanviet} · {c.word.meaning}</Text>
        <Btn kind="soft" title="🔊 Nghe" onPress={() => speak(c.word.word)} />
      </View>
    );
    case 'live': return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 30 }}>
        <Chip text="Phòng thi Live" />
        <T style={{ fontSize: 28, fontWeight: '800', textAlign: 'center' }}>Tối nay 20:00, 30 câu, 10 phút</T>
        <T style={{ color: C.ink3, textAlign: 'center' }}>Đấu nhanh với tối đa 50 người. Đúng và nhanh thì lên Bảng vàng.</T>
        <Btn title="Vào phòng" onPress={() => router.push('/phong-thi')} />
      </View>
    );
    case 'end': return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 }}>
        <T style={{ fontSize: 22, fontWeight: '700' }}>Hết feed hôm nay</T>
        <T style={{ color: C.ink3, textAlign: 'center' }}>Ôn tập luôn mở. Viết một câu nhớ cho chữ bạn vừa học?</T>
        <Btn title="Viết câu nhớ" onPress={() => router.push('/viet')} />
      </View>
    );
    default: return null;
  }
}

function NewChar({ ch, uid }: { ch: Character; uid: string }) {
  const [added, setAdded] = useState(false);
  const [replay, setReplay] = useState(0);
  const [stamp, setStamp] = useState(0);
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingTop: 80, paddingHorizontal: 24, gap: 8 }}>
      <Chip text={`Chữ mới · HSK ${ch.level}`} />
      <Pressable onPress={() => setReplay((r) => r + 1)}><StrokeChar hanzi={ch.hanzi} size={230} replay={replay} /></Pressable>
      <Animated.View entering={FadeInDown.duration(500).springify()} style={{ alignItems: 'center' }}>
        <T style={{ fontSize: 30, fontWeight: '700' }}>{ch.pinyin} · {ch.hanviet}</T>
        <T style={{ color: C.ink2 }}>{ch.meaning?.split(' / ').slice(0, 2).join(', ')}</T>
        {ch.scene && <T style={{ color: C.ink3, fontSize: 14, marginTop: 4 }}>{ch.scene.person} ở {ch.scene.spot?.toLowerCase()} {ch.scene.place?.toLowerCase()}</T>}
      </Animated.View>
      <Stamp trigger={stamp} ch="记" />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 'auto', marginBottom: 28 }}>
        <Btn kind="soft" title="Nghe" onPress={() => speak(ch.hanzi)} />
        <Btn kind="soft" title="Học kỹ" onPress={() => router.push(`/hoc/${encodeURIComponent(ch.hanzi)}`)} />
        <Btn title={added ? 'Đã thêm' : 'Thêm vào ôn tập'} disabled={added} onPress={async () => { await gradeItem(uid, 'char', ch.hanzi, 3, { mode: 'feed', isNew: true }); setAdded(true); setStamp((s) => s + 1); }} />
      </View>
    </View>
  );
}

function ToneQuiz({ ch }: { ch: Character }) {
  const [pick, setPick] = useState<number | null>(null);
  const [stamp, setStamp] = useState(0);
  const { style, shake } = useShake();
  const right = ch.scene?.tone ?? 5;
  const opts = [[1, 'trên'], [2, 'lên'], [3, 'dưới'], [4, 'xuống']] as const;
  return (
    <View style={{ flex: 1, backgroundColor: C.card, paddingTop: 110, paddingHorizontal: 24 }}>
      <Stamp trigger={stamp} />
      <T style={{ fontSize: 12, fontWeight: '700', letterSpacing: 1, color: C.ink3 }}>THANH ĐIỆU</T>
      <T han style={{ fontSize: 120 }}>{ch.hanzi}</T>
      <T style={{ fontSize: 18 }}>{ch.scene?.person} ngồi ở đâu?</T>
      <Animated.View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 22 }, style]}>
        {opts.map(([t, label]) => (
          <Pressable key={t} onPress={() => { setPick(t); speak(ch.hanzi); if (t === right) setStamp((s) => s + 1); else shake(); }}
            style={{ width: '47%', height: 62, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: pick === t ? (t === right ? C.tealSoft : C.warnSoft) : C.paper2 }}>
            <Text style={{ fontSize: 17, fontWeight: '700', color: pick === t ? (t === right ? C.teal : C.warn) : C.ink }}>{label}</Text>
          </Pressable>
        ))}
      </Animated.View>
      <T style={{ marginTop: 16, color: pick === right ? C.teal : C.warn }}>{pick === null ? '' : pick === right ? `Đúng rồi: ${ch.pinyin}. Lướt tiếp nhé.` : `Chưa đúng. ${ch.scene?.person} ở ${ch.scene?.spot?.toLowerCase()} ${ch.scene?.place?.toLowerCase()}.`}</T>
    </View>
  );
}

function ReviewCard({ card, ch, uid }: { card: CardRow; ch: Character; uid: string }) {
  const [val, setVal] = useState('');
  const [res, setRes] = useState<boolean | null>(null);
  const [stamp, setStamp] = useState(0);
  const { style, shake } = useShake();
  return (
    <View style={{ flex: 1, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
      <Stamp trigger={stamp} />
      <Text style={{ color: '#F1E9DD', fontSize: 12, fontWeight: '700' }}>ÔN TẬP · GÕ PINYIN</Text>
      <Text style={{ color: '#F1E9DD', fontSize: 140, fontFamily: 'serif' }}>{ch.hanzi}</Text>
      <Animated.View style={style}>
        <TextInput value={val} onChangeText={setVal} editable={res === null} placeholder="pinyin, ví dụ ni3" placeholderTextColor="#7a6e62" autoCapitalize="none" autoCorrect={false}
          onSubmitEditing={async () => {
            const ok = pinyinMatches(val, ch.pinyin).ok;
            setRes(ok); speak(ch.hanzi);
            if (ok) setStamp((s) => s + 1); else shake();
            await gradeItem(uid, 'char', card.item_id, ok ? 3 : 1, { mode: 'feed', answer: val, correct: ok });
          }}
          style={{ width: 240, height: 52, borderRadius: 14, textAlign: 'center', fontSize: 20, color: '#F1E9DD', backgroundColor: '#2A241F', borderWidth: 1, borderColor: '#3A3129' }} />
      </Animated.View>
      {res !== null && <Text style={{ fontSize: 18, color: res ? '#7FD1C4' : C.gold }}>{res ? 'Đúng' : 'Đáp án'}: {ch.pinyin} · {ch.hanviet}</Text>}
    </View>
  );
}

function PostCard({ post, uid, liked, setLiked, down, setDown, active }: { post: Post; uid: string; liked: Set<string>; setLiked: (s: Set<string>) => void; down: Set<string>; setDown: (s: Set<string>) => void; active: boolean }) {
  const isDown = down.has(post.id);
  const [reported, setReported] = useState(false);
  const [toneOn, setToneOn] = useState(false);
  const isLiked = liked.has(post.id);
  const [count, setCount] = useState(post.like_count);
  const [blot, setBlot] = useState({ x: 0, y: 0, n: 0 });
  const like = async (fromDouble = false) => {
    if (isLiked && fromDouble) return;
    tap();
    const s = new Set(liked);
    if (isLiked) { s.delete(post.id); setCount((n) => n - 1); } else { s.add(post.id); setCount((n) => n + 1); }
    setLiked(s);
    await toggleLike(uid, post.id, isLiked);
  };
  const dbl = Gesture.Tap().numberOfTaps(2).runOnJS(true).onEnd((e) => { setBlot({ x: e.x, y: e.y, n: blot.n + 1 }); like(true); });
  return (
    <GestureDetector gesture={dbl}>
      <View style={{ flex: 1, backgroundColor: post.kind === 'video' ? C.ink : C.paper2, paddingTop: 90, paddingLeft: 26, paddingRight: 90 }}>
        <InkBlot x={blot.x} y={blot.y} trigger={blot.n} />
        <Chip text={(post.promo ? 'Quảng bá lớp học' : post.kind === 'lesson' ? 'Bài mini' : post.hanzi ? `Câu nhớ cho ${post.hanzi}` : 'Bài đăng') + (post.is_lucbat ? ' · Chuẩn lục bát' : '')} />
        {post.hanzi && <T han style={{ fontSize: 110, marginVertical: 12 }}>{post.hanzi}</T>}
        {post.lines?.length ? <T style={{ fontSize: 24, fontStyle: 'italic', lineHeight: 32 }}>{post.lines[0]}{'\n'}{post.lines[1]}</T> : post.body && !post.media?.length ? <T style={{ fontSize: 18, lineHeight: 26 }}>{post.body}</T> : null}
        <PostMedia post={post} active={active} />
        <ToneVote post={post} on={toneOn} onChange={setToneOn} />
        <Link href={`/cau-nho/${post.id}`} style={{ position: 'absolute', left: 26, bottom: 30, fontWeight: '700', color: C.ink }}>@{post.author?.handle}</Link>
        <View style={{ position: 'absolute', right: 14, bottom: 110, alignItems: 'center', gap: 6 }}>
          <Pressable onPress={() => like()} style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: isLiked ? C.seal : C.card }}><Text style={{ fontSize: 20, color: isLiked ? '#FFF6EE' : C.ink }}>♥</Text></Pressable>
          <T style={{ fontSize: 12, fontWeight: '600' }}>{count}</T>
          <Pressable onPress={() => router.push(`/cau-nho/${post.id}`)} style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, marginTop: 10 }}><T han style={{ fontSize: 18, fontWeight: '700' }}>评</T></Pressable>
          <T style={{ fontSize: 12, fontWeight: '600' }}>{post.comment_count}</T>
          <Pressable onPress={() => router.push({ pathname: '/viet', params: { chu: post.hanzi ?? '', remix: post.id } })} style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, marginTop: 10 }}><T han style={{ fontSize: 18, fontWeight: '700' }}>写</T></Pressable>
          <T style={{ fontSize: 12, fontWeight: '600' }}>Viết</T>
          <Pressable onPress={() => { tap(); Share.share({ message: `${post.lines?.join(' / ') ?? post.body ?? 'Câu nhớ trên Xiu'} ${WEB_ORIGIN}/cau-nho/${post.id}` }); }}
            accessibilityLabel="Chia sẻ" style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, marginTop: 10 }}><Text style={{ fontSize: 18 }}>↗</Text></Pressable>
          <Pressable onPress={async () => { tap(); const s = new Set(down); if (isDown) s.delete(post.id); else s.add(post.id); setDown(s); await toggleDownvote(uid, post.id, isDown); }}
            accessibilityLabel="Không hữu ích" style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: isDown ? C.ink : C.card, marginTop: 10 }}><Text style={{ color: isDown ? C.paper : C.ink }}>▼</Text></Pressable>
          <Pressable onPress={async () => { if (reported) return; tap(); await report(uid, 'post', post.id, 'user_report'); setReported(true); }}
            accessibilityLabel="Báo cáo" style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, marginTop: 6 }}><Text style={{ color: reported ? C.seal : C.ink }}>⚑</Text></Pressable>
        </View>
      </View>
    </GestureDetector>
  );
}

function ReadCard() {
  const text = '今天是春节。我和家人一起吃饭。妈妈做的饭很好吃。';
  return (
    <View style={{ flex: 1, paddingTop: 120, paddingHorizontal: 28, gap: 12 }}>
      <T style={{ fontSize: 32, fontWeight: '600' }}>Tết nhà tôi</T>
      <T han style={{ fontSize: 26, lineHeight: 44 }}>{text}</T>
      <Chip text="Đọc ngắn" tone="teal" />
      <T style={{ color: C.ink2 }}>Hôm nay là Tết. Tôi ăn cơm cùng gia đình. Cơm mẹ nấu rất ngon.</T>
      <Btn kind="dark" title="Nghe cả bài" onPress={() => speak(text, 0.75)} style={{ alignSelf: 'flex-start' }} />
    </View>
  );
}

function Sponsor() {
  return (
    <View style={{ flex: 1, backgroundColor: C.paper2, paddingTop: 120, paddingHorizontal: 22, gap: 12 }}>
      <View style={{ borderRadius: 20, overflow: 'hidden', backgroundColor: C.card }}>
        <View style={{ height: 190, backgroundColor: C.teal, padding: 18, justifyContent: 'flex-end' }}>
          <Text style={{ color: '#F6F1E7', fontSize: 40, fontWeight: '700', fontFamily: 'serif' }}>留学</Text>
          <Text style={{ color: '#F6F1E7' }}>liúxué · lưu học · du học</Text>
        </View>
        <View style={{ padding: 16 }}><T style={{ fontWeight: '700' }}>Chỗ cho đối tác tài trợ</T><T style={{ color: C.ink3, fontSize: 14 }}>Trung tâm, luyện thi, du học. Chỉ hiện với tài khoản miễn phí.</T></View>
      </View>
      <Chip text="Tài trợ · Pro không có quảng cáo" />
    </View>
  );
}

function Paywall({ uid, reload }: { uid: string; reload: () => void }) {
  const [msg, setMsg] = useState('');
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 }}>
      <T style={{ fontSize: 20, fontWeight: '700' }}>Hết 5 chữ mới miễn phí hôm nay</T>
      <T style={{ color: C.ink2, textAlign: 'center' }}>Xem 1 quảng cáo ngắn để mở thêm 5 chữ, hoặc thử Pro để mở HSK 2 đến 9.</T>
      <Btn kind="dark" title="Xem quảng cáo 30 giây: +5 chữ" style={{ width: 300 }} onPress={async () => {
        const r = await showRewarded(uid, 'new5');
        setMsg(r === 'earned' ? 'Đã mở thêm 5 chữ.' : r === 'closed' ? 'Cần xem hết quảng cáo để nhận thưởng.' : 'Quảng cáo chưa sẵn sàng, thử lại sau.');
        if (r === 'earned') setTimeout(reload, 2500);
      }} />
      <Btn title="Dùng thử Pro 7 ngày, không quảng cáo" style={{ width: 300 }} onPress={() => router.push('/pro')} />
      <T style={{ color: C.ink3, fontSize: 12 }}>{msg || 'Ôn tập luôn miễn phí.'}</T>
    </View>
  );
}
