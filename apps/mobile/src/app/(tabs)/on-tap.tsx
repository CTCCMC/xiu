import type { CardRow, Character, Grade } from '@xiu/core';
import { GRADES, meaningMatches, pinyinMatches, previewIntervals } from '@xiu/core';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { charMap, dueCards, gradeItem } from '@/lib/data';
import { speak } from '@/lib/speech';
import { C } from '@/lib/theme';
import { Seal, Stamp, T, styles, useShake } from '@/ui';

type Mode = 'py' | 'hv' | 'nghia';

export default function ReviewScreen() {
  const { session, refresh } = useAuth();
  const uid = session?.user.id;
  const [queue, setQueue] = useState<CardRow[] | null>(null);
  const [chars, setChars] = useState<Map<string, Character>>(new Map());
  const [idx, setIdx] = useState(0);
  const [mode, setMode] = useState<Mode>('py');
  const [val, setVal] = useState('');
  const [res, setRes] = useState<null | { ok: boolean; toneOnly: boolean }>(null);
  const [stamp, setStamp] = useState(0);
  const [done, setDone] = useState(0);
  const started = useRef(Date.now());
  const { style, shake } = useShake();

  useFocusEffect(useCallback(() => {
    if (!uid) return;
    (async () => {
      setChars(await charMap());
      setQueue((await dueCards(uid, 100)).filter((c) => c.item_type === 'char'));
      setIdx(0);
    })();
  }, [uid]));

  const card = queue?.[idx];
  const ch = card ? chars.get(card.item_id) : undefined;
  const iv = card ? previewIntervals(card) : {};

  function check() {
    if (!ch) return;
    const r = mode === 'py' ? pinyinMatches(val, ch.pinyin) : { ok: meaningMatches(val, (mode === 'hv' ? ch.hanviet : ch.meaning) ?? ''), toneOnly: false };
    setRes(r);
    speak(ch.hanzi);
    if (r.ok) setStamp((s) => s + 1); else shake();
  }
  async function grade(g: Grade) {
    if (!uid || !card) return;
    await gradeItem(uid, 'char', card.item_id, g, { mode, answer: val, correct: res?.ok, ms: Date.now() - started.current });
    setVal(''); setRes(null); setDone((d) => d + 1); setIdx((i) => i + 1); started.current = Date.now();
    if (done === 0) refresh();
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 18, gap: 14, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <View style={styles.row}>
            <T style={styles.h1}>Ôn tập</T>
            <View style={{ flex: 1 }} />
            <T style={{ fontWeight: '700' }}>{queue ? `${Math.min(idx + 1, queue.length)} / ${queue.length}` : ''}</T>
          </View>
          <View style={{ flexDirection: 'row', gap: 4, padding: 3, borderRadius: 10, backgroundColor: C.paper2 }}>
            {([['py', 'Pinyin'], ['hv', 'Hán Việt'], ['nghia', 'Nghĩa']] as [Mode, string][]).map(([m, l]) => (
              <Pressable key={m} onPress={() => { setMode(m); setRes(null); setVal(''); }} style={{ flex: 1, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: mode === m ? C.card : 'transparent' }}>
                <Text style={{ fontWeight: '600', color: C.ink }}>{l}</Text>
              </Pressable>
            ))}
          </View>
          {queue && (!card || !ch) ? (
            <View style={[styles.box, { alignItems: 'center', gap: 10, padding: 28 }]}>
              <Seal ch="好" size={72} />
              <T style={{ fontSize: 20, fontWeight: '700' }}>{done ? `Xong ${done} thẻ` : 'Không có thẻ nào đến hạn'}</T>
              <T style={{ color: C.ink3, textAlign: 'center' }}>{done ? 'Chuỗi ngày hôm nay đã được giữ.' : 'Lướt feed để học chữ mới.'}</T>
            </View>
          ) : ch ? (
            <View style={[styles.box, { alignItems: 'center', gap: 16, paddingVertical: 28 }]}>
              <Stamp trigger={stamp} size={68} />
              <T style={{ fontSize: 150, fontFamily: 'serif', lineHeight: 170 }}>{ch.hanzi}</T>
              <Animated.View style={style}>
                <TextInput value={val} onChangeText={setVal} editable={!res} onSubmitEditing={check} returnKeyType="done" autoCapitalize="none" autoCorrect={false}
                  placeholder={mode === 'py' ? 'ni3 hoặc nǐ' : mode === 'hv' ? 'không cần dấu' : 'nghĩa chính'}
                  style={[styles.input, { width: 280, height: 58, fontSize: 22, textAlign: 'center', borderWidth: 2, borderColor: res ? (res.ok ? C.teal : C.gold) : C.line }]} />
              </Animated.View>
              {res ? (
                <>
                  <T style={{ fontSize: 17, fontWeight: '700', color: res.ok ? C.teal : C.warn, textAlign: 'center' }}>
                    {res.ok ? 'Đúng: ' : res.toneOnly ? 'Đúng âm, sai thanh: ' : 'Chưa đúng: '}{ch.pinyin} · {ch.hanviet} · {ch.meaning?.split(' / ')[0]}
                  </T>
                  {ch.scene && <T style={{ color: C.ink3 }}>{ch.scene.person} ở {ch.scene.spot?.toLowerCase()} {ch.scene.place?.toLowerCase()}</T>}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                    {GRADES.map((g) => (
                      <Pressable key={g.key} onPress={() => grade(g.rating)} style={{ width: 78, height: 58, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: ['#F2C9BD', '#F7E8C8', '#DCEFEB', C.paper2][g.rating - 1] }}>
                        <Text style={{ fontWeight: '700', color: ['#8A2A1A', '#6B4600', '#0F766E', C.ink][g.rating - 1] }}>{g.label}</Text>
                        <Text style={{ fontSize: 11, color: C.ink2 }}>{iv[g.rating]}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              ) : (
                <Pressable onPress={check} style={{ height: 50, paddingHorizontal: 26, borderRadius: 14, backgroundColor: C.ink, justifyContent: 'center' }}><Text style={{ color: C.paper, fontWeight: '700' }}>Kiểm tra</Text></Pressable>
              )}
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
