import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { supabase, vnToday } from '@/lib/supabase';
import { groupProgress, nudge, openChest } from '@/lib/more';
import Animated, { BounceIn } from 'react-native-reanimated';
import { C } from '@/lib/theme';
import { Btn, Flame, Seal, T, styles, tap } from '@/ui';

interface Group { id: string; name: string; weekly_goal: number; invite_code: string }
interface Member { user_id: string; seal: string; name: string; today: boolean; week: number }

export default function Groups() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [groups, setGroups] = useState<Group[]>([]);
  const [active, setActive] = useState<Group | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [gStreak, setGStreak] = useState(0);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [nudged, setNudged] = useState<Set<string>>(new Set());

  const loadGroups = useCallback(async () => {
    if (!uid) return;
    const { data } = await supabase().from('group_members').select('group:study_groups(*)').eq('user_id', uid);
    const gs = (data ?? []).map((r: { group: Group | Group[] }) => (Array.isArray(r.group) ? r.group[0] : r.group)).filter(Boolean) as Group[];
    setGroups(gs);
    setActive((a) => a ?? gs[0] ?? null);
  }, [uid]);
  useEffect(() => { loadGroups(); }, [loadGroups]);

  useEffect(() => {
    if (!active) return;
    (async () => {
      const sb = supabase();
      const { data: ms } = await sb.from('group_members').select('user_id, profile:profiles(display_name, seal_char)').eq('group_id', active.id);
      const ids: string[] = (ms ?? []).map((m: { user_id: string }) => m.user_id);
      const { data: acts } = await sb.from('daily_activity').select('user_id, day, reviews, new_items, feed_cards, frozen').in('user_id', ids).gte('day', vnToday(-60));
      type A = { user_id: string; day: string; reviews: number; new_items: number; feed_cards: number; frozen: boolean };
      const ok = (a: A) => a.reviews > 0 || a.feed_cards >= 5 || a.frozen;
      const weekStart = vnToday(-((new Date().getDay() + 6) % 7));
      const list: Member[] = (ms ?? []).map((m: { user_id: string; profile: { display_name: string; seal_char: string } | { display_name: string; seal_char: string }[] }) => {
        const p = Array.isArray(m.profile) ? m.profile[0] : m.profile;
        const mine = ((acts ?? []) as A[]).filter((a) => a.user_id === m.user_id);
        return { user_id: m.user_id, seal: p.seal_char, name: p.display_name, today: mine.some((a) => a.day === vnToday() && ok(a)), week: mine.filter((a) => a.day >= weekStart).reduce((s, a) => s + a.reviews + a.new_items + a.feed_cards, 0) };
      });
      setMembers(list);
      let n = 0;
      for (let d = list.every((m) => m.today) ? 0 : -1; d > -60; d--) {
        const day = vnToday(d);
        if (!ids.every((id) => ((acts ?? []) as A[]).some((a) => a.user_id === id && a.day === day && ok(a)))) break;
        n++;
      }
      setGStreak(n);
    })();
  }, [active]);

  const total = members.reduce((s, m) => s + m.week, 0);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 14 }}>
        <View style={styles.row}><Pressable onPress={() => router.back()} hitSlop={12}><T style={{ fontSize: 22 }}>‹</T></Pressable><T style={styles.h1}>Thư phòng</T></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {groups.map((g) => <Btn key={g.id} kind={active?.id === g.id ? 'dark' : 'soft'} title={g.name} onPress={() => setActive(g)} />)}
        </ScrollView>
        {active && (
          <>
            <View style={{ backgroundColor: C.ink, borderRadius: 20, padding: 18, gap: 12 }}>
              <View style={styles.row}><Flame size={44} /><View><Text style={{ color: C.paper, fontSize: 30, fontWeight: '700' }}>{gStreak} ngày</Text><Text style={{ color: '#CBBFAF', fontSize: 12 }}>Chuỗi nhóm · mã mời {active.invite_code}</Text></View></View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                {members.map((m) => (
                  <View key={m.user_id} style={{ alignItems: 'center', gap: 4, width: 60 }}>
                    <Seal ch={m.seal} size={44} bg={m.today ? C.seal : '#3A3129'} fg={m.today ? '#FFF6EE' : C.mute} />
                    <Text style={{ fontSize: 11, color: m.today ? '#7FD1C4' : C.gold }}>{m.today ? 'Đã học' : 'Chưa học'}</Text>
                    {!m.today && m.user_id !== uid && (
                      <Pressable disabled={nudged.has(m.user_id)} onPress={async () => { tap(); await nudge(uid!, m.user_id, 'group'); setNudged(new Set([...nudged, m.user_id])); }}
                        style={{ paddingHorizontal: 8, height: 26, borderRadius: 8, justifyContent: 'center', backgroundColor: nudged.has(m.user_id) ? '#3A3129' : C.flame }}>
                        <Text style={{ color: '#FFF6EE', fontSize: 11, fontWeight: '700' }}>{nudged.has(m.user_id) ? 'Đã nhắc' : 'Nhắc'}</Text>
                      </Pressable>
                    )}
                  </View>
                ))}
              </View>
            </View>
            <View style={[styles.box, { gap: 8 }]}>
              <View style={styles.row}><T style={{ fontWeight: '700', flex: 1 }}>Mục tiêu tuần: {active.weekly_goal} thẻ</T><T style={styles.muted}>{total}</T></View>
              <View style={{ height: 10, borderRadius: 5, backgroundColor: C.paper2, overflow: 'hidden' }}><View style={{ width: `${Math.min(100, (total / active.weekly_goal) * 100)}%`, height: '100%', backgroundColor: C.teal }} /></View>
              <Chest groupId={active.id} />
            </View>
          </>
        )}
        <View style={[styles.box, { gap: 10 }]}>
          <T style={{ fontWeight: '700' }}>Tạo Thư phòng</T>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Tên nhóm" />
          <Btn title="Tạo" onPress={async () => {
            if (!name.trim()) return;
            const { data, error } = await supabase().from('study_groups').insert({ name: name.trim(), owner: uid }).select().single();
            if (error) { setMsg(error.message); return; }
            await supabase().from('group_members').insert({ group_id: data.id, user_id: uid });
            setName(''); setActive(data); loadGroups();
          }} />
        </View>
        <View style={[styles.box, { gap: 10 }]}>
          <T style={{ fontWeight: '700' }}>Vào bằng mã</T>
          <TextInput style={styles.input} value={code} onChangeText={setCode} placeholder="Mã 6 ký tự" autoCapitalize="characters" />
          <Btn kind="dark" title="Vào nhóm" onPress={async () => {
            const { data: g } = await supabase().from('study_groups').select('*').eq('invite_code', code.trim().toUpperCase()).maybeSingle();
            if (!g) { setMsg('Mã không đúng.'); return; }
            const { error } = await supabase().from('group_members').insert({ group_id: g.id, user_id: uid });
            setMsg(error ? error.message : `Đã vào ${g.name}.`); setCode(''); setActive(g); loadGroups();
          }} />
        </View>
        {!!msg && <T style={styles.muted}>{msg}</T>}
      </ScrollView>
    </SafeAreaView>
  );
}

function Chest({ groupId }: { groupId: string }) {
  const [p, setP] = useState<{ cards: number; goal: number; opened: boolean } | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { groupProgress(groupId).then(setP); }, [groupId]);
  if (!p) return null;
  if (p.opened) return <T style={{ color: C.teal, fontWeight: '700' }}>Đã mở rương tuần này. Hẹn tuần sau!</T>;
  const ready = p.cards >= p.goal;
  return (
    <View style={{ gap: 6 }}>
      {ready ? (
        <Animated.View entering={BounceIn}>
          <Btn title="🎁 Mở Rương Thư phòng" onPress={async () => {
            const r = await openChest(groupId);
            tap('success');
            setMsg(r === 'ok' ? 'Mỗi người +2 băng giữ chuỗi và Khung Thư phòng!' : r === 'already_opened' ? 'Rương đã được mở.' : 'Chưa đủ mục tiêu.');
            setTimeout(() => groupProgress(groupId).then(setP), 1500);
          }} />
        </Animated.View>
      ) : <T style={styles.muted}>🔒 Còn {p.goal - p.cards} thẻ nữa để mở Rương: +2 băng giữ chuỗi mỗi người và Khung Thư phòng.</T>}
      {!!msg && <T style={{ fontWeight: '700' }}>{msg}</T>}
    </View>
  );
}
