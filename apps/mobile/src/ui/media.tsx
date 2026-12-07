import type { Post } from '@xiu/core';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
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
export function PostMedia({ post, active = true }: { post: Post; active?: boolean }) {
  const m = post.media?.[0];
  return (
    <View style={{ gap: 8 }}>
      {m && post.kind === 'photo' && <Image source={{ uri: m.url }} style={{ width: '100%', aspectRatio: 1, borderRadius: 14 }} />}
      {m && post.kind === 'video' && <FeedVideo uri={m.url} active={active} />}
      {m && post.kind === 'voice' && <Voice uri={m.url} />}
      {!!m?.caption && <Text style={{ fontSize: 16, lineHeight: 23, color: post.kind === 'video' ? '#F6F1E7' : C.ink }}>{m.caption}</Text>}
      {post.promo && (
        <Pressable onPress={() => router.push(`/lop/${post.promo!.slug}`)} style={{ alignSelf: 'flex-start', backgroundColor: C.gold, borderRadius: 12, paddingHorizontal: 14, height: 40, justifyContent: 'center' }}>
          <Text style={{ fontWeight: '700', color: C.ink }}>Xem lớp: {post.promo.title}</Text>
        </Pressable>
      )}
    </View>
  );
}
