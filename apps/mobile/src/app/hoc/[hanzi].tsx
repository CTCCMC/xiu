import type { Character, Post, Word } from '@xiu/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInRight } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { charMap, gradeItem, myMnemonic, newAllowance, nextNewChars, wordsFor } from '@/lib/data';
import { speak } from '@/lib/speech';
import { C } from '@/lib/theme';
import { Btn, Chip, Stamp, StrokeChar, T, styles } from '@/ui';

const STEPS = ['Bộ phận', 'Âm', 'Câu nhớ', 'Từ'];
const TRANSFER: Record<string, 'teal' | 'warn' | 'seal'> = { 'Giống': 'teal', 'Gần giống': 'warn', 'Bẫy': 'seal' };

export default function Lesson() {
  const { hanzi: raw } = useLocalSearchParams<{ hanzi: string }>();
  const hanzi = decodeURIComponent(raw ?? '');
  const { session, isPro } = useAuth();
  const uid = session?.user.id;
  const [ch, setCh] = useState<Character | null>(null);
  const [words, setWords] = useState<Word[]>([]);
  const [mn, setMn] = useState<Post | null>(null);
  const [step, setStep] = useState(0);
  const [replay, setReplay] = useState(0);
  const [stamp, setStamp] = useState(0);

  useEffect(() => {
    (async () => {
      setCh((await charMap()).get(hanzi) ?? null);
      setWords(await wordsFor(hanzi));
      if (uid) setMn(await myMnemonic(uid, hanzi));
    })();
  }, [hanzi, uid]);

  if (!ch) return <SafeAreaView style={styles.screen} />;
  if (!isPro && ch.level > 1) {
    return (
      <SafeAreaView style={[styles.screen, { padding: 24, gap: 12, justifyContent: 'center' }]}>
        <T style={styles.h1}>{ch.hanzi} thuộc HSK {ch.level}</T>
        <T style={{ color: C.ink2 }}>Bản miễn phí gồm HSK 1 và ôn tập không giới hạn. Pro mở HSK 2 đến 9.</T>
        <Btn title="Dùng thử Pro 7 ngày" onPress={() => router.push('/pro')} />
        <Btn kind="soft" title="Quay lại" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }
  const sc = ch.scene;

  async function finish() {
    if (!uid || !ch) return;
    if ((await newAllowance(uid, isPro)) <= 0) { router.push('/pro'); return; }
    await gradeItem(uid, 'char', ch.hanzi, 3, { mode: 'lesson', isNew: true });
    setStamp((s) => s + 1);
    const next = await nextNewChars(uid, 1, isPro);
    setTimeout(() => (next[0] ? router.replace(`/hoc/${encodeURIComponent(next[0].hanzi)}`) : router.back()), 900);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Stamp trigger={stamp} ch="记" />
      <View style={[styles.row, { paddingHorizontal: 18, paddingTop: 6 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12}><T style={{ fontSize: 22 }}>‹</T></Pressable>
        <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: C.paper2, overflow: 'hidden' }}>
          <View style={{ width: `${(step + 1) * 25}%`, height: '100%', backgroundColor: C.seal }} />
        </View>
        {ch.status === 'draft' && <Chip text="Nháp" tone="warn" />}
      </View>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 14 }}>
        <View style={{ alignItems: 'center' }}>
          <Pressable onPress={() => setReplay((r) => r + 1)}><StrokeChar hanzi={ch.hanzi} size={220} replay={replay} /></Pressable>
          <T style={{ fontSize: 30, fontWeight: '700' }}>{ch.pinyin}</T>
          <T style={{ color: C.ink2 }}>{ch.hanviet} · {ch.meaning?.split(' / ').slice(0, 2).join(', ')}</T>
          <Pressable onPress={() => speak(ch.hanzi)} style={{ marginTop: 6 }}><Chip text="Nghe ▶" /></Pressable>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {STEPS.map((s, i) => (
            <Pressable key={s} onPress={() => setStep(i)} style={{ flex: 1, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: step === i ? C.ink : i < step ? C.sealSoft : C.paper2 }}>
              <Text style={{ fontWeight: '700', fontSize: 13, color: step === i ? C.paper : C.ink }}>{s}</Text>
            </Pressable>
          ))}
        </View>
        <Animated.View key={step} entering={FadeInRight.duration(260)} style={[styles.box, { gap: 12, minHeight: 200 }]}>
          {step === 0 && (ch.components.length ? ch.components.map((c) => (
            <View key={c.glyph} style={[styles.row, { backgroundColor: C.paper, borderRadius: 14, padding: 12 }]}>
              <T han style={{ fontSize: 44 }}>{c.glyph}</T><T style={{ fontSize: 17, fontWeight: '700' }}>{c.name ?? 'chưa đặt tên'}</T>
            </View>
          )) : <T style={{ color: C.ink3 }}>Chữ này là một hình đơn. Nhớ nguyên hình.</T>)}
          {step === 1 && sc && (
            <>
              <T style={styles.h2}>{ch.pinyin} = {sc.person} + {sc.place} + {sc.spot?.toLowerCase()}</T>
              {[[`Phụ âm đầu ${sc.initial || '(không có)'}`, sc.person], [`Vần ${sc.final}`, sc.place], [`Thanh ${sc.tone === 5 ? 'nhẹ' : sc.tone}`, sc.spot]].map(([l, v]) => (
                <View key={l} style={{ backgroundColor: C.paper, borderRadius: 12, padding: 12 }}><T style={styles.muted}>{l}</T><T style={{ fontSize: 18, fontWeight: '700' }}>{v}</T></View>
              ))}
            </>
          )}
          {step === 2 && (
            <Animated.View entering={FadeIn} style={{ gap: 10 }}>
              {mn ? (
                <>
                  {mn.lines?.length ? <T style={{ fontSize: 24, fontStyle: 'italic', lineHeight: 32 }}>{mn.lines[0]}{'\n'}{mn.lines[1]}</T> : <T style={{ fontSize: 17, lineHeight: 25 }}>{mn.body}</T>}
                  <T style={styles.muted}>của @{mn.author?.handle} · {mn.like_count} thích</T>
                </>
              ) : <T style={{ color: C.ink3 }}>Chưa có câu nhớ cho {ch.hanzi}. Viết câu đầu tiên nhé.</T>}
              <Btn kind="soft" title="Viết câu của bạn" onPress={() => router.push({ pathname: '/viet', params: { chu: ch.hanzi } })} />
            </Animated.View>
          )}
          {step === 3 && (words.length ? words.map((w) => (
            <View key={w.word} style={[styles.row, { backgroundColor: C.paper, borderRadius: 12, padding: 10 }]}>
              <T han style={{ fontSize: 24, width: 80 }}>{w.word}</T>
              <View style={{ flex: 1 }}><T style={{ fontWeight: '700' }}>{w.pinyin} · {w.hanviet}</T><T style={styles.muted} numberOfLines={2}>{w.meaning}</T></View>
              {w.transfer && TRANSFER[w.transfer] && <Chip text={w.transfer} tone={TRANSFER[w.transfer]} />}
            </View>
          )) : <T style={{ color: C.ink3 }}>Chưa có từ ghép HSK 1 đến 2.</T>)}
        </Animated.View>
        {step < 3 ? <Btn title="Tiếp" onPress={() => setStep(step + 1)} /> : <Btn title="Xong, thêm vào ôn tập" onPress={finish} disabled={stamp > 0} />}
      </ScrollView>
    </SafeAreaView>
  );
}
