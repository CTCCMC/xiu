import type { Post } from '@xiu/core';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { router } from 'expo-router';
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { type OcrBox, type Sub, hanziIn, subAt } from '@/lib/more';
import { speak } from '@/lib/speech';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { MiniLesson, ReadAlongButton, TagBar, ToneCurve } from '@/ui/extras';
import { Btn, IconBtn, Pill, SIZE } from '@/ui';
import { C } from '@/lib/theme';

function FeedVideo({ uri, active, subs }: { uri: string; active: boolean; subs?: Sub[] }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = true; p.muted = true; p.timeUpdateEventInterval = 0.25; });
  const { currentTime } = useEvent(player, 'timeUpdate', { currentTime: 0, currentLiveTimestamp: null, currentOffsetFromLive: null, bufferedPosition: 0 });
  const [mode, setMode] = useState<'all' | 'zh' | 'off'>('all');
  const [open, setOpen] = useState<Sub | null>(null);
  useEffect(() => { if (active) player.play(); else player.pause(); }, [active, player]);
  const cur = mode === 'off' ? null : subAt(subs, currentTime);
  return (
    <View style={{ borderRadius: 14, overflow: 'hidden', backgroundColor: '#000' }}>
      <Pressable onPress={() => { player.muted = !player.muted; }}>
        <VideoView player={player} style={{ width: '100%', aspectRatio: 9 / 12 }} contentFit="cover" nativeControls={false} />
      </Pressable>
      {!!subs?.length && (
        <View style={{ position: 'absolute', top: 8, right: 8, flexDirection: 'row', gap: 4 }}>
          {(['all', 'zh', 'off'] as const).map((m) => <Pill key={m} tone="glass" active={mode === m} text={m === 'all' ? 'Phụ đề' : m === 'zh' ? 'Hán' : 'Tắt'} onPress={() => setMode(m)} />)}
        </View>
      )}
      {cur && (
        <Pressable onPress={() => setOpen(open === cur ? null : cur)} style={{ position: 'absolute', left: 10, right: 10, bottom: 12, backgroundColor: 'rgba(20,16,13,.72)', borderRadius: 12, padding: 8, alignItems: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 20, fontFamily: 'serif' }}>{cur.zh}</Text>
          {mode === 'all' && <Text style={{ color: '#fff', fontSize: 13 }}>{cur.py}</Text>}
          {mode === 'all' && <Text style={{ color: C.gold, fontSize: 13 }}>{cur.vi}</Text>}
        </Pressable>
      )}
      {open && <LinePanel line={open} onClose={() => setOpen(null)} floating />}
    </View>
  );
}

function LinePanel({ line, onClose, floating }: { line: { zh: string; py: string; vi: string }; onClose: () => void; floating?: boolean }) {
  return (
    <View style={[{ backgroundColor: C.card, borderRadius: 14, padding: 12, gap: 6 }, floating && { position: 'absolute', left: 10, right: 10, top: 40 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1, fontSize: 24, fontFamily: 'serif', color: C.ink }}>{line.zh}</Text>
        <IconBtn size="sm" icon="🔊" label="Nghe" onPress={() => speak(line.zh)} />
        <IconBtn size="sm" icon="✕" label="Đóng" onPress={onClose} />
      </View>
      <Text style={{ color: C.ink }}>{line.py}</Text>
      <Text style={{ color: C.ink3 }}>{line.vi}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {hanziIn(line.zh).map((h) => <Pill key={h} han text={h} onPress={() => router.push(`/hoc/${encodeURIComponent(h)}`)} />)}
      </View>
      <Text style={{ color: C.ink3, fontSize: 11 }}>Do AI nhận dạng, có thể sai.</Text>
    </View>
  );
}

/** One photo shown at its true aspect ratio with tappable boxes over the Chinese text found by AI. */
function OcrImage({ uri, boxes, width }: { uri: string; boxes?: OcrBox[]; width: number }) {
  const [ratio, setRatio] = useState(1);
  const [sel, setSel] = useState<OcrBox | null>(null);
  useEffect(() => { Image.getSize(uri, (w, h) => setRatio(w / h), () => {}); }, [uri]);
  const h = Math.min(width / ratio, width * 1.25);
  const w = h * ratio;
  return (
    <View style={{ width, alignItems: 'center', gap: 6 }}>
      <View style={{ width: w, height: h }}>
        <Image source={{ uri }} style={{ width: w, height: h, borderRadius: 14 }} />
        {boxes?.map((b, i) => (
          <Pressable key={i} accessibilityLabel={`${b.zh}: ${b.vi}`} onPress={() => setSel(sel === b ? null : b)}
            style={{ position: 'absolute', left: b.x * w, top: b.y * h, width: Math.max(24, b.w * w), height: Math.max(24, b.h * h), borderWidth: 2, borderColor: sel === b ? C.gold : 'rgba(184,50,31,.9)', backgroundColor: sel === b ? 'rgba(231,182,81,.25)' : 'rgba(184,50,31,.12)', borderRadius: 6 }} />
        ))}
      </View>
      {!!boxes?.length && !sel && <Text style={{ color: C.ink3, fontSize: 12 }}>Đã tìm {boxes.length} cụm chữ · chạm khung để tra</Text>}
      {sel && <View style={{ width }}><LinePanel line={sel} onClose={() => setSel(null)} /></View>}
    </View>
  );
}

function Voice({ uri }: { uri: string }) {
  const player = useAudioPlayer(uri);
  const st = useAudioPlayerStatus(player);
  return (
    <Pressable onPress={() => { if (st.playing) player.pause(); else { if (st.didJustFinish || st.currentTime >= (st.duration || 0)) player.seekTo(0); player.play(); } }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderRadius: 999, paddingHorizontal: 16, height: SIZE.md, alignSelf: 'flex-start' }}>
      <Text style={{ fontSize: 18 }}>{st.playing ? '❚❚' : '▶'}</Text>
      <View style={{ width: 140, height: 4, borderRadius: 2, backgroundColor: C.paper2 }}>
        <View style={{ width: `${st.duration ? (st.currentTime / st.duration) * 100 : 0}%`, height: 4, borderRadius: 2, backgroundColor: C.seal }} />
      </View>
      <Text style={{ color: C.ink3, fontSize: 12 }}>{Math.round(st.duration || 0)}s</Text>
    </Pressable>
  );
}

/** Photo, video (muted autoplay while on screen, tap to unmute), voice clip, caption and class promotion button. */
function Photos({ media }: { media: Post['media'] }) {
  const { width } = useWindowDimensions();
  const w = width - 120;
  const [i, setI] = useState(0);
  if (media.length === 1) return <OcrImage uri={media[0].url} boxes={media[0].ocr} width={w} />;
  return (
    <View>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ width: w, borderRadius: 14 }}
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / w))}>
        {media.map((p) => <OcrImage key={p.url} uri={p.url} boxes={p.ocr} width={w} />)}
      </ScrollView>
      <Text style={{ position: 'absolute', right: 8, top: 8, backgroundColor: 'rgba(0,0,0,.5)', color: '#fff', borderRadius: 10, paddingHorizontal: 8, fontSize: 12 }}>{i + 1}/{media.length}</Text>
    </View>
  );
}

export function PostMedia({ post, active = true }: { post: Post; active?: boolean }) {
  const m = post.media?.[0];
  return (
    <View style={{ gap: 8 }}>
      {m && post.kind === 'photo' && <Photos media={post.media} />}
      {m && post.kind === 'video' && <FeedVideo uri={m.url} active={active} subs={m.subs} />}
      {m && post.kind === 'voice' && <ToneCurve curve={m.curve} />}
      {m && post.kind === 'voice' && <Voice uri={m.url} />}
      {!!m?.caption && <Text style={{ fontSize: 16, lineHeight: 23, color: post.kind === 'video' ? '#F6F1E7' : C.ink }}>{m.caption}</Text>}
      {post.kind === 'voice' && !!m?.caption && <ReadAlongButton text={m.caption} />}
      {post.kind === 'lesson' && post.cards && <MiniLesson cards={post.cards} />}
      {!!post.place && <Text style={{ color: post.kind === 'video' ? '#cbbfaf' : C.ink3, fontSize: 13 }} onPress={() => router.push('/ban-do')}>📍 {post.place}{post.city ? `, ${post.city}` : ''} · Bản đồ chữ</Text>}
      <TagBar post={post} dark={post.kind === 'video'} />
      {post.promo && (
        <Btn kind="gold" size="sm" block={false} title={`Xem lớp: ${post.promo.title}`} onPress={() => router.push(`/lop/${post.promo!.slug}`)} />
      )}
    </View>
  );
}
