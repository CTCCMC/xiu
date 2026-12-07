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
import { Btn, Flame, Seal, T, styles, Tiles } from '@/ui';
import DateTimePicker from '@react-native-community/datetimepicker';
import { sealBg, setExamDate } from '@/lib/more';
import { RollingNumber } from '@/ui/motion';


export default function Me() {
  const { session, profile, streak, isPro, refresh } = useAuth();
  const uid = session?.user.id;
  const [known, setKnown] = useState(0);
  const [pick, setPick] = useState(false);
  const [points, setPoints] = useState(0);

  useFocusEffect(useCallback(() => {
    if (!uid) return;
    myCards(uid).then((cs) => setKnown(cs.filter((c) => c.item_type === 'char' && c.stability >= 21).length));
    supabase().from('points').select('amount').eq('user_id', uid).then(({ data }) => setPoints((data ?? []).reduce((s: number, r: { amount: number }) => s + r.amount, 0)));
  }, [uid]));

  if (!profile) return null;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 14 }}>
        <View style={styles.row}>
          <Seal ch={profile.seal_char} size={64} bg={sealBg(profile.seal_style)} />
          <View><T style={styles.h1}>{profile.display_name}</T><T style={styles.muted}>@{profile.handle}{isPro ? ' · Pro' : ''} · {creatorTitle(points)} ({points} điểm)</T></View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={[styles.box, { flex: 1 }]}><RollingNumber value={known} style={{ fontSize: 22, fontWeight: '700', color: C.ink }} /><T style={styles.muted}>chữ đã thuộc</T></View>
          <Pressable onPress={() => router.push('/chuoi')} style={[styles.box, { flex: 1 }]}><View style={styles.row}><Flame size={20} /><RollingNumber value={streak} style={{ fontSize: 22, fontWeight: '700', color: C.ink }} /></View><T style={styles.muted}>ngày liên tục</T></Pressable>
          <View style={[styles.box, { flex: 1 }]}><T style={{ fontSize: 22, fontWeight: '700' }}>{profile.streak_freezes}</T><T style={styles.muted}>đóng băng</T></View>
        </View>
        <View style={[styles.box, { gap: 8 }]}>
          <T style={styles.h2}>Mời bạn học cùng</T>
          <T style={{ color: C.ink2 }}>Bạn bè nhận 14 ngày Pro. Bạn nhận 1 tháng Pro khi họ đăng ký.</T>
          <View style={styles.row}><T style={{ flex: 1, fontSize: 18, fontWeight: '700', letterSpacing: 2 }}>{profile.invite_code}</T>
            <Btn kind="dark" title="Chia sẻ" onPress={() => Share.share({ message: `Học tiếng Trung cùng mình trên Xiu, nhận 14 ngày Pro: ${WEB_ORIGIN}/dang-nhap?moi=${profile.invite_code}` })} /></View>
        </View>
        <T style={styles.h2}>Khám phá</T>
        <Tiles items={[
          { to: '/chuoi', g: '火', title: 'Chuỗi ngày', sub: 'Chuỗi đôi, đóng băng' },
          { to: '/thu-phong', g: '书', title: 'Thư phòng', sub: 'Học nhóm 3 đến 5 người' },
          { to: '/phong-thi', g: '试', title: 'Phòng thi Live', sub: 'Chủ nhật 20:00' },
          { to: '/ban-do', g: '图', title: 'Bản đồ chữ', sub: 'Biển hiệu quanh bạn' },
          { to: '/lop', g: '班', title: 'Lớp học', sub: 'Lớp của người dạy' },
          { to: '/qua', g: '礼', title: 'Quà, con dấu', sub: 'Tặng bạn, đổi con dấu' },
          { to: '/wrapped', g: '秀', title: 'Xiu Wrapped', sub: 'Tổng kết tháng và năm' },
          ...(!isPro ? [{ to: '/pro', g: '星', title: 'Xiu Pro', sub: 'Không quảng cáo, HSK 2 đến 9' }] : []),
        ]} />
        <View style={[styles.box, { gap: 8 }]}>
          <T style={styles.h2}>Ngày thi HSK</T>
          {profile.exam_date && <T>Còn {Math.max(0, Math.ceil((new Date(profile.exam_date + 'T00:00:00+07:00').getTime() - Date.now()) / 86400000))} ngày · {new Date(profile.exam_date).toLocaleDateString('vi-VN')}</T>}
          {pick ? (
            <DateTimePicker value={profile.exam_date ? new Date(profile.exam_date) : new Date()} mode="date" minimumDate={new Date()} onChange={async (e, d) => {
              setPick(false);
              if (e.type === 'set' && d) { await setExamDate(profile.id, new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 10)); refresh(); }
            }} />
          ) : (
            <View style={styles.row}>
              <Btn kind="soft" title={profile.exam_date ? 'Đổi ngày' : 'Đặt ngày thi'} onPress={() => setPick(true)} />
              {profile.exam_date && <Btn kind="soft" title="Xoá" onPress={async () => { await setExamDate(profile.id, null); refresh(); }} />}
            </View>
          )}
        </View>
        <Pressable onPress={async () => { await restorePurchases(); refresh(); }}><Text style={{ color: C.ink3, textAlign: 'center', marginTop: 6 }}>Khôi phục giao dịch</Text></Pressable>
        <Btn kind="soft" block title="Đăng xuất" onPress={() => supabase().auth.signOut()} />
        <T style={[styles.muted, { textAlign: 'center' }]}>Xưởng sáng tạo cho người dạy dùng trên máy tính.</T>
      </ScrollView>
    </SafeAreaView>
  );
}
