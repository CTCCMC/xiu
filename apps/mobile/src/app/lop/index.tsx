import { formatVnd } from '@xiu/core';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { styles, T, Empty, ScreenHeader } from '@/ui';

interface Row { id: string; slug: string; title: string; cover_glyph: string; price_iap_vnd: number | null; price_vnd: number; student_count: number; iap_product_id: string | null }

export default function Classes() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [rows, setRows] = useState<Row[]>([]);
  const [mine, setMine] = useState<Set<string>>(new Set());
  useEffect(() => {
    (async () => {
      const { data } = await supabase().from('classes').select('id, slug, title, cover_glyph, price_vnd, price_iap_vnd, student_count, iap_product_id').eq('status', 'live').order('student_count', { ascending: false });
      setRows((data ?? []) as Row[]);
      if (uid) {
        const { data: e } = await supabase().from('enrollments').select('class_id').eq('user_id', uid);
        setMine(new Set((e ?? []).map((x: { class_id: string }) => x.class_id)));
      }
    })();
  }, [uid]);
  // In the app a class is shown only if it can be bought in the app (store product) or the learner already owns it.
  const visible = rows.filter((r) => mine.has(r.id) || r.iap_product_id);
  return (
    <SafeAreaView style={styles.screen}>
      <FlatList data={visible} keyExtractor={(r) => r.id} contentContainerStyle={{ padding: 18, gap: 12 }}
        ListHeaderComponent={<View style={{ marginBottom: 6 }}><ScreenHeader title="Lớp học" sub="Lớp của người dạy đã xác minh." /></View>}
        ListEmptyComponent={<Empty g="班" title="Chưa có lớp nào đang mở" sub="Lớp của người dạy đã xác minh sẽ hiện ở đây. Bài học trong lớp tự vào lịch ôn tập của bạn." />}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/lop/${item.slug}`)} style={[styles.box, styles.row, { padding: 0, overflow: 'hidden' }]}>
            <View style={{ width: 90, height: 90, backgroundColor: '#2A241F', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.paper, fontSize: 34, fontFamily: 'serif' }}>{item.cover_glyph}</Text></View>
            <View style={{ flex: 1, padding: 12 }}>
              <T style={{ fontWeight: '700' }} numberOfLines={2}>{item.title}</T>
              <T style={styles.muted}>{mine.has(item.id) ? 'Đã có trong tài khoản' : `${formatVnd(item.price_iap_vnd ?? item.price_vnd)} · ${item.student_count} học viên`}</T>
            </View>
          </Pressable>
        )} />
    </SafeAreaView>
  );
}
