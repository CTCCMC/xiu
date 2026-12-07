import type { Post } from '@xiu/core';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { MiniLesson, ReadAlongButton, TagBar, ToneCurve } from '@/ui/extras';
import { C } from '@/lib/theme';

function FeedVideo({ uri, active }: { uri: string; active: boolean }) {
  const player = useVideoPlayer(uri, (p) => { p.loop = true; p.muted = true; });
  useEffect(() => { if (active) player.play(); else player.pause(); }, [active, player]);
  return (
    <Pressable onPress={() => { player.muted = !player.muted; }}>
      <VideoView player={player} style={{ width: '100%', aspectRatio: 9 / 12, borderRadius: 14, backgroundColor: '#000' }} contentFit="cover" nativeControls={false} />
    </Pressable>
  );
}

function Voice({ uri }: { uri: string }) {
  const player = useAudioPlayer(uri);
  const st = useAudioPlayerStatus(player);
  return (
    <Pressable onPress={() => { if (st.playing) player.pause(); else { if (st.didJustFinish || st.currentTime >= (st.duration || 0)) player.seekTo(0); player.play(); } }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderRadius: 999, paddingHorizontal: 16, height: 48, alignSelf: 'flex-start' }}>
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
  if (media.length === 1) return <Image source={{ uri: media[0].url }} style={{ width: '100%', aspectRatio: 1, borderRadius: 14 }} />;
  return (
    <View>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ width: w, borderRadius: 14 }}
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / w))}>
        {media.map((p) => <Image key={p.url} source={{ uri: p.url }} style={{ width: w, height: w, borderRadius: 14 }} />)}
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
      {m && post.kind === 'video' && <FeedVideo uri={m.url} active={active} />}
      {m && post.kind === 'voice' && <ToneCurve curve={m.curve} />}
      {m && post.kind === 'voice' && <Voice uri={m.url} />}
      {!!m?.caption && <Text style={{ fontSize: 16, lineHeight: 23, color: post.kind === 'video' ? '#F6F1E7' : C.ink }}>{m.caption}</Text>}
      {post.kind === 'voice' && !!m?.caption && <ReadAlongButton text={m.caption} />}
      {post.kind === 'lesson' && post.cards && <MiniLesson cards={post.cards} />}
      {!!post.place && <Text style={{ color: post.kind === 'video' ? '#cbbfaf' : C.ink3, fontSize: 13 }} onPress={() => router.push('/ban-do')}>📍 {post.place}{post.city ? `, ${post.city}` : ''} · Bản đồ chữ</Text>}
      <TagBar post={post} dark={post.kind === 'video'} />
      {post.promo && (
        <Pressable onPress={() => router.push(`/lop/${post.promo!.slug}`)} style={{ alignSelf: 'flex-start', backgroundColor: C.gold, borderRadius: 12, paddingHorizontal: 14, height: 40, justifyContent: 'center' }}>
          <Text style={{ fontWeight: '700', color: C.ink }}>Xem lớp: {post.promo.title}</Text>
        </Pressable>
      )}
    </View>
  );
}
