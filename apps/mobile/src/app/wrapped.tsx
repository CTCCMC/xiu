import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View, useWindowDimensions, type HostInstance } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';
import { useAuth } from '@/lib/auth';
import { myWrapped, storiesFor, type Wrapped, wrappedRange } from '@/lib/more';
import { C } from '@/lib/theme';
import { Btn, tap } from '@/ui';

export default function WrappedScreen() {
  const { session, profile } = useAuth();
  const { width } = useWindowDimensions();
  const [kind, setKind] = useState<'month' | 'year'>('month');
  const [w, setW] = useState<Wrapped | null>(null);
  const [i, setI] = useState(0);
  const card = useRef<HostInstance>(null);
  const range = wrappedRange(kind);
  useEffect(() => { if (session) { setW(null); setI(0); myWrapped(range.from, range.to).then(setW).catch(() => setW(null)); } }, [session, kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const stories = w ? storiesFor(w, range.label, profile?.display_name ?? 'Bạn') : [];
  const s = stories[i];
  const cw = Math.min(width - 40, 380);

  async function share() {
    if (!card.current) return;
    const uri = await captureRef(card, { format: 'png', quality: 1 });
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Xiu Wrapped' });
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#0F0C0A', alignItems: 'center', gap: 12 }}>
      <View style={{ flexDirection: 'row', width: cw, alignItems: 'center', gap: 8, paddingTop: 6 }}>
        <Pressable onPress={() => router.back()}><Text style={{ color: C.mute, fontSize: 22 }}>✕</Text></Pressable>
        <View style={{ flex: 1 }} />
        {(['month', 'year'] as const).map((k) => (
          <Pressable key={k} onPress={() => { tap(); setKind(k); }} style={{ backgroundColor: kind === k ? C.paper : '#2A2420', borderRadius: 999, paddingHorizontal: 14, height: 34, justifyContent: 'center' }}>
            <Text style={{ color: kind === k ? C.ink : C.paper, fontWeight: '700' }}>{k === 'month' ? 'Tháng này' : 'Năm nay'}</Text>
          </Pressable>
        ))}
      </View>
      {!s ? <Text style={{ color: C.mute, marginTop: 80 }}>Đang tổng kết...</Text> : (
        <>
          <View style={{ flexDirection: 'row', gap: 4, width: cw }}>
            {stories.map((_, k) => <View key={k} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: k <= i ? C.paper : '#3A3129' }} />)}
          </View>
          <Pressable onPress={(e) => { tap(); setI(e.nativeEvent.locationX < cw / 3 ? Math.max(0, i - 1) : Math.min(stories.length - 1, i + 1)); }}>
            <View ref={card} collapsable={false} style={{ width: cw, aspectRatio: 9 / 16, borderRadius: 24, backgroundColor: s.bg, padding: 28, justifyContent: 'space-between' }}>
              <Animated.Text key={'k' + i + kind} entering={FadeIn.duration(400)} style={{ color: s.fg, opacity: 0.8, letterSpacing: 1, fontSize: 13, textTransform: 'uppercase' }}>{s.kicker}</Animated.Text>
              <View style={{ gap: 12 }}>
                <Animated.Text key={'b' + i + kind} entering={ZoomIn.springify().damping(12)} style={{ color: s.fg, fontSize: s.big.length > 6 ? 58 : 104, fontWeight: '800', fontFamily: s.han ? 'serif' : undefined }}>{s.big}</Animated.Text>
                <Animated.Text key={'l' + i + kind} entering={FadeIn.delay(250).duration(500)} style={{ color: s.fg, fontSize: 21, lineHeight: 29 }}>{s.line}</Animated.Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: s.fg, fontWeight: '800' }}>Xiu 秀</Text>
                <Text style={{ color: s.fg, opacity: 0.7 }}>{i + 1}/{stories.length}</Text>
              </View>
            </View>
          </Pressable>
          <Btn title="Chia sẻ thẻ này" onPress={share} style={{ width: cw }} />
        </>
      )}
    </SafeAreaView>
  );
}
