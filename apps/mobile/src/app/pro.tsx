import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { proPackages, restorePurchases, type ProPackage } from '@/lib/purchases';
import { C } from '@/lib/theme';
import { Btn, Seal, T, styles, tap } from '@/ui';

const BENEFITS = ['Không quảng cáo', 'HSK 2 đến 9', 'Chữ mới không giới hạn', 'Đọc ngắn và Nghe không giới hạn', 'Chấm thanh điệu khi đọc câu', 'Giảm 20% mọi lớp học', '2 lượt đóng băng chuỗi mỗi tuần'];

export default function Pro() {
  const { isPro, refresh } = useAuth();
  const [pkgs, setPkgs] = useState<ProPackage[] | null>(null);
  const [sel, setSel] = useState(0);
  const [msg, setMsg] = useState('');
  useEffect(() => { proPackages().then(setPkgs).catch(() => setPkgs([])); }, []);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: C.ink }]}>
      <ScrollView contentContainerStyle={{ padding: 22, gap: 16 }}>
        <Pressable onPress={() => router.back()} hitSlop={12}><Text style={{ color: C.paper, fontSize: 26 }}>×</Text></Pressable>
        <View style={styles.row}><Seal ch="秀" size={40} /><Text style={{ color: C.paper, fontSize: 26, fontWeight: '700' }}>Xiu Pro</Text></View>
        {BENEFITS.map((b) => <Text key={b} style={{ color: '#CBBFAF', fontSize: 16 }}>✓  {b}</Text>)}
        {isPro ? <T style={{ color: '#7FD1C4', fontSize: 17, fontWeight: '700' }}>Bạn đang dùng Pro.</T> : pkgs === null ? <ActivityIndicator color={C.paper} /> : pkgs.length === 0 ? (
          <T style={{ color: '#CBBFAF' }}>Gói Pro sẽ có khi app được phát hành trên App Store và Google Play.</T>
        ) : (
          <>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {pkgs.map((p, i) => (
                <Pressable key={p.id} onPress={() => { tap(); setSel(i); }} style={{ flex: 1, padding: 14, borderRadius: 14, borderWidth: sel === i ? 2 : 1, borderColor: sel === i ? C.flame : '#3A3129' }}>
                  <Text style={{ color: C.paper, fontWeight: '700' }}>{p.title}</Text><Text style={{ color: '#CBBFAF' }}>{p.price}</Text>
                </Pressable>
              ))}
            </View>
            <Btn title="Dùng thử 7 ngày" onPress={async () => { const ok = await pkgs[sel].buy(); setMsg(ok ? 'Đã kích hoạt Pro.' : 'Chưa hoàn tất giao dịch.'); setTimeout(refresh, 2500); }} />
          </>
        )}
        <Pressable onPress={async () => { await restorePurchases(); refresh(); }}><Text style={{ color: C.mute, textAlign: 'center' }}>Khôi phục giao dịch</Text></Pressable>
        {!!msg && <Text style={{ color: C.paper, textAlign: 'center' }}>{msg}</Text>}
        <Text style={{ color: C.mute, fontSize: 12, lineHeight: 18 }}>Gói tự gia hạn, huỷ bất cứ lúc nào trong cài đặt tài khoản App Store hoặc Google Play.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
