import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Animated, { BounceIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { type Cosmetic, type Friend, type Gift, EARN_LABEL, GIFT_ERR, claimMilestones, cosmetics, equip, friends, markGiftsSeen, myGifts, sealBg, sendFreeze } from '@/lib/more';
import { C } from '@/lib/theme';
import { Btn, Seal, T, styles, tap } from '@/ui';

/** Gifts and the wardrobe. Paid seal styles are only sold on the web, so the app shows owned and earned items only. */
export default function GiftsScreen() {
  const { session, profile, refresh } = useAuth();
  const uid = session?.user.id;
  const [all, setAll] = useState<Cosmetic[]>([]);
  const [owned, setOwned] = useState<Set<string>>(new Set());
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [fr, setFr] = useState<Friend[]>([]);
  const [to, setTo] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const [fresh, setFresh] = useState<string[]>([]);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const got = await claimMilestones();
      if (got.length) { setFresh(got); tap('success'); }
      const [c, g, f] = await Promise.all([cosmetics(uid), myGifts(uid), friends(uid)]);
      setAll(c.all); setOwned(c.owned); setGifts(g); setFr(f);
      if (g.some((x) => !x.seen_at)) markGiftsSeen();
    })();
  }, [uid]);

  const nameOf = (id: string | null) => all.find((c) => c.id === id)?.name ?? id;
  const isCurrent = (c: Cosmetic) => {
    const short = c.id.replace(/^(seal|theme|frame)-/, '');
    return c.kind === 'seal' ? profile?.seal_style === short : c.kind === 'theme' ? profile?.theme === short : profile?.frame === short;
  };
  const visible = all.filter((c) => owned.has(c.id) || c.price_vnd === 0 || c.earned_by);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 16 }}>
        <Pressable onPress={() => router.back()}><T style={{ color: C.ink3 }}>← Quay lại</T></Pressable>
        <T style={{ fontSize: 28, fontWeight: '800' }}>Quà và con dấu</T>
        {fresh.length > 0 && <Animated.View entering={BounceIn} style={{ backgroundColor: C.gold, borderRadius: 16, padding: 14 }}><T style={{ fontWeight: '700' }}>🎉 Bạn vừa mở khoá: {fresh.map(nameOf).join(', ')}</T></Animated.View>}

        {gifts.length > 0 && (
          <View style={{ gap: 8 }}>
            <T style={{ fontSize: 18, fontWeight: '800' }}>Quà nhận được</T>
            {gifts.map((g) => (
              <View key={g.id} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: C.card, borderRadius: 16, padding: 12, borderWidth: g.seen_at ? 0 : 2, borderColor: C.seal }}>
                <Seal ch={g.from?.seal_char ?? '友'} size={36} />
                <View style={{ flex: 1 }}>
                  <T><Text style={{ fontWeight: '800' }}>{g.from?.display_name}</Text> tặng bạn {g.kind === 'freeze' ? '1 băng giữ chuỗi' : `con dấu ${nameOf(g.cosmetic_id)}`}</T>
                  {!!g.note && <T style={{ color: C.ink3 }}>“{g.note}”</T>}
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={{ backgroundColor: C.card, borderRadius: 18, padding: 14, gap: 10 }}>
          <T style={{ fontSize: 18, fontWeight: '800' }}>Tặng băng giữ chuỗi</T>
          {fr.length === 0 ? <T style={{ color: C.ink3 }}>Theo dõi nhau, mở chuỗi đôi hoặc vào chung Thư phòng để tặng quà.</T> : (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                {fr.map((f) => (
                  <Pressable key={f.id} onPress={() => { tap(); setTo(f.id); }} style={{ alignItems: 'center', gap: 4, width: 70, opacity: to && to !== f.id ? 0.45 : 1 }}>
                    <Seal ch={f.seal_char} size={48} bg={to === f.id ? C.seal : C.ink} />
                    <T numberOfLines={1} style={{ fontSize: 12 }}>{f.display_name}</T>
                  </Pressable>
                ))}
              </ScrollView>
              <TextInput style={styles.input} maxLength={120} placeholder="Lời nhắn (không bắt buộc)" value={note} onChangeText={setNote} />
              <Btn kind="dark" disabled={!to} title={`Tặng 1 băng (bạn có ${profile?.streak_freezes ?? 0})`} onPress={async () => {
                const r = await sendFreeze(to!, note);
                if (r === 'ok') { tap('success'); refresh(); }
                setMsg(r === 'ok' ? 'Đã tặng!' : GIFT_ERR[r] ?? r);
              }} />
              {!!msg && <T style={{ color: C.ink3 }}>{msg}</T>}
            </>
          )}
        </View>

        <T style={{ fontSize: 18, fontWeight: '800' }}>Tủ đồ</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {visible.map((c) => {
            const own = owned.has(c.id) || c.price_vnd === 0;
            const short = c.id.replace(/^(seal|theme|frame)-/, '');
            return (
              <View key={c.id} style={{ width: '47%', backgroundColor: C.card, borderRadius: 18, padding: 12, gap: 6, alignItems: 'center' }}>
                {c.kind === 'seal' ? <Seal ch={profile?.seal_char ?? '学'} size={52} bg={sealBg(short)} />
                  : <View style={{ width: 52, height: 52, borderRadius: 14, borderWidth: c.kind === 'frame' ? 4 : 0, borderColor: C.gold, backgroundColor: c.kind === 'theme' ? (short === 'muc-dem' ? C.ink : C.paper2) : 'transparent' }} />}
                <T style={{ fontWeight: '700', textAlign: 'center' }}>{c.name}</T>
                {own ? (isCurrent(c) ? <T style={{ color: C.teal, fontWeight: '700' }}>Đang dùng</T>
                  : <Btn kind="soft" title="Dùng" onPress={async () => { await equip(uid!, c); refresh(); }} />)
                  : <T style={{ color: C.ink3, fontSize: 12, textAlign: 'center' }}>Mở khoá: {EARN_LABEL[c.earned_by ?? ''] ?? c.earned_by}</T>}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
