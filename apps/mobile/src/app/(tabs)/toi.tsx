import { creatorTitle } from '@xiu/core';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Share, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { myCards } from '@/lib/data';
import { restorePurchases } from '@/lib/purchases';
import { supabase, WEB_ORIGIN } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { Btn, Flame, Seal, T, styles } from '@/ui';

export default function Me() {
  const { session, profile, streak, isPro, refresh } = useAuth();
  const uid = session?.user.id;
  const [known, setKnown] = useState(0);
  const [points, setPoints] = useState(0);

  useFocusEffect(useCallback(() => {
    if (!uid) return;
    myCards(uid).then((cs) => setKnown(cs.filter((c) => c.item_type === 'char' && c.stability >= 21).length));
    supabase().from('points').select('amount').eq('user_id', uid).then(({ data }) => setPoints((data ?? []).reduce((s: number, r: { amount: number }) => s + r.amount, 0)));
  }, [uid]));

  if (!profile) return null;
  const Item = ({ title, sub, to }: { title: string; sub: string; to: string }) => (
    <Pressable onPress={() => router.push(to as never)} style={[styles.box, styles.row]}>
      <View style={{ flex: 1 }}><T style={{ fontWeight: '700' }}>{title}</T><T style={styles.muted}>{sub}</T></View><T>›</T>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 14 }}>
        <View style={styles.row}>
          <Seal ch={profile.seal_char} size={64} />
          <View><T style={styles.h1}>{profile.display_name}</T><T style={styles.muted}>@{profile.handle}{isPro ? ' · Pro' : ''} · {creatorTitle(points)} ({points} điểm)</T></View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={[styles.box, { flex: 1 }]}><T style={{ fontSize: 22, fontWeight: '700' }}>{known}</T><T style={styles.muted}>chữ đã thuộc</T></View>
          <Pressable onPress={() => router.push('/chuoi')} style={[styles.box, { flex: 1 }]}><View style={styles.row}><Flame size={20} /><T style={{ fontSize: 22, fontWeight: '700' }}>{streak}</T></View><T style={styles.muted}>ngày liên tục</T></Pressable>
          <View style={[styles.box, { flex: 1 }]}><T style={{ fontSize: 22, fontWeight: '700' }}>{profile.streak_freezes}</T><T style={styles.muted}>đóng băng</T></View>
        </View>
        <View style={[styles.box, { gap: 8 }]}>
          <T style={styles.h2}>Mời bạn học cùng</T>
          <T style={{ color: C.ink2 }}>Bạn bè nhận 14 ngày Pro. Bạn nhận 1 tháng Pro khi họ đăng ký.</T>
          <View style={styles.row}><T style={{ flex: 1, fontSize: 18, fontWeight: '700', letterSpacing: 2 }}>{profile.invite_code}</T>
            <Btn kind="dark" title="Chia sẻ" onPress={() => Share.share({ message: `Học tiếng Trung cùng mình trên Xiu, nhận 14 ngày Pro: ${WEB_ORIGIN}/dang-nhap?moi=${profile.invite_code}` })} /></View>
        </View>
        <Item title="Chuỗi ngày và chuỗi đôi" sub="Giữ lửa cùng bạn bè" to="/chuoi" />
        <Item title="Thư phòng" sub="Học nhóm 3 đến 5 người" to="/thu-phong" />
        <Item title="Lớp học" sub="Lớp của người dạy đã xác minh" to="/lop" />
        {!isPro && <Item title="Xiu Pro" sub="Không quảng cáo, HSK 2 đến 9" to="/pro" />}
        <Pressable onPress={async () => { await restorePurchases(); refresh(); }}><Text style={{ color: C.ink3, textAlign: 'center', marginTop: 6 }}>Khôi phục giao dịch</Text></Pressable>
        <Btn kind="soft" title="Đăng xuất" onPress={() => supabase().auth.signOut()} />
        <T style={[styles.muted, { textAlign: 'center' }]}>Xưởng sáng tạo cho người dạy dùng trên máy tính.</T>
      </ScrollView>
    </SafeAreaView>
  );
}
