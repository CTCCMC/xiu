import { creatorTitle } from '@xiu/core';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { Seal, T, styles } from '@/ui';

type Tab = 'week' | 'friends' | 'creators';
interface Row { user_id: string; handle: string; display_name: string; seal_char: string; score: number; sub: string }

export default function Board() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [tab, setTab] = useState<Tab>('week');
  const [rows, setRows] = useState<Row[]>([]);

  useFocusEffect(useCallback(() => {
    if (!uid) return;
    (async () => {
      const sb = supabase();
      if (tab === 'creators') {
        const { data } = await sb.from('creator_leaderboard').select('*').order('points', { ascending: false }).limit(50);
        setRows((data ?? []).map((r: { user_id: string; handle: string; display_name: string; seal_char: string; points: number; defaults: number }) => ({ ...r, score: r.points, sub: `${creatorTitle(r.points)} · ${r.defaults} câu mặc định` })));
        return;
      }
      const now = new Date(Date.now() + 7 * 3600000);
      now.setUTCDate(now.getUTCDate() - ((now.getUTCDay() + 6) % 7));
      let ids: string[] | null = null;
      if (tab === 'friends') {
        const { data: f } = await sb.from('follows').select('followee').eq('follower', uid);
        ids = [uid, ...(f ?? []).map((x: { followee: string }) => x.followee)];
      }
      let q = sb.from('daily_activity').select('user_id, reviews, new_items, feed_cards').gte('day', now.toISOString().slice(0, 10));
      if (ids) q = q.in('user_id', ids);
      const { data: acts } = await q.limit(5000);
      const sums = new Map<string, number>();
      for (const a of acts ?? []) sums.set(a.user_id, (sums.get(a.user_id) ?? 0) + a.reviews + a.new_items + a.feed_cards);
      const top = [...sums.entries()].sort((a, b) => b[1] - a[1]).slice(0, 50);
      const { data: ps } = await sb.from('profiles').select('id, handle, display_name, seal_char').in('id', top.map((t) => t[0]));
      const pm = new Map((ps ?? []).map((p: { id: string; handle: string; display_name: string; seal_char: string }) => [p.id, p]));
      setRows(top.filter(([id]) => pm.has(id)).map(([id, score]) => ({ user_id: id, handle: pm.get(id)!.handle, display_name: pm.get(id)!.display_name, seal_char: pm.get(id)!.seal_char, score, sub: 'thẻ tuần này' })));
    })();
  }, [tab, uid]));

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={{ padding: 18, gap: 12 }}>
        <T style={styles.h1}>Bảng vàng</T>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {([['week', 'Tuần'], ['friends', 'Bạn bè'], ['creators', 'Sáng tác']] as [Tab, string][]).map(([t, l]) => (
            <Pressable key={t} onPress={() => setTab(t)} style={{ paddingHorizontal: 16, height: 38, borderRadius: 12, justifyContent: 'center', backgroundColor: tab === t ? C.ink : C.paper2 }}>
              <Text style={{ fontWeight: '700', color: tab === t ? C.paper : C.ink }}>{l}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <FlatList data={rows} keyExtractor={(r) => r.user_id} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40 }}
        ListEmptyComponent={<T style={styles.muted}>Chưa có ai trên bảng.</T>}
        renderItem={({ item, index }) => (
          <View style={[styles.row, { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.paper2, backgroundColor: item.user_id === uid ? '#FBF3EE' : undefined }]}>
            <T style={{ width: 26, fontWeight: '700', color: index < 3 ? C.seal : C.ink3 }}>{index + 1}</T>
            <Seal ch={item.seal_char ?? '学'} size={36} />
            <View style={{ flex: 1 }}><T style={{ fontWeight: '700' }}>{item.display_name}</T><T style={styles.muted}>{item.sub}</T></View>
            <T style={{ fontWeight: '700' }}>{item.score}</T>
          </View>
        )} />
    </SafeAreaView>
  );
}
