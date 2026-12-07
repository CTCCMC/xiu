import { STREAK_MILESTONES } from '@xiu/core';

import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { showRewarded } from '@/lib/ads';
import { useAuth } from '@/lib/auth';
import { supabase, vnToday } from '@/lib/supabase';
import { nudge } from '@/lib/more';
import { C } from '@/lib/theme';
import { Btn, Flame, Seal, styles, T, tap, ScreenHeader } from '@/ui';
import { RollingNumber } from '@/ui/motion';

interface Pair { id: string; status: string; incoming: boolean; partner: { id: string; handle: string; display_name: string; seal_char: string }; days: number; today: boolean }

export default function Streak() {
  const { session, profile, streak, isPro, refresh } = useAuth();
  const uid = session?.user.id;
  const [week, setWeek] = useState<{ day: string; ok: boolean; frozen: boolean }[]>([]);
  const [pairs, setPairs] = useState<Pair[]>([]);
  const [handle, setHandle] = useState('');
  const [msg, setMsg] = useState('');
  const [nudged, setNudged] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    if (!uid) return;
    const sb = supabase();
    const days = Array.from({ length: 7 }, (_, i) => vnToday(i - 6));
    const { data: act } = await sb.from('daily_activity').select('*').eq('user_id', uid).in('day', days);
    type A = { day: string; reviews: number; feed_cards: number; frozen: boolean };
    const m = new Map<string, A>((act ?? []).map((a: A) => [a.day, a]));
    setWeek(days.map((d) => { const a = m.get(d); return { day: d, ok: !!a && (a.reviews > 0 || a.feed_cards >= 5 || a.frozen), frozen: !!a?.frozen }; }));
    const { data: ps } = await sb.from('pair_streaks').select('*').or(`user_a.eq.${uid},user_b.eq.${uid}`).neq('status', 'ended');
    const out: Pair[] = [];
    for (const p of ps ?? []) {
      const pid = p.user_a === uid ? p.user_b : p.user_a;
      const { data: partner } = await sb.from('profiles').select('id, handle, display_name, seal_char').eq('id', pid).single();
      if (!partner) continue;
      const { data: d } = await sb.rpc('pair_streak_days', { p_pair: p.id });
      const { data: pa } = await sb.from('daily_activity').select('reviews, feed_cards, frozen').eq('user_id', pid).eq('day', vnToday()).maybeSingle();
      out.push({ id: p.id, status: p.status, incoming: p.status === 'pending' && p.user_b === uid, partner, days: Number(d ?? 0), today: !!pa && (pa.reviews > 0 || pa.feed_cards >= 5 || pa.frozen) });
    }
    setPairs(out);
  }, [uid]);
  useEffect(() => { load(); }, [load]);

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 14 }}>
        <ScreenHeader title="Chuỗi ngày" sub="Học mỗi ngày để giữ lửa, một mình hoặc cùng bạn." />
        <View style={{ backgroundColor: C.ink, borderRadius: 22, padding: 20, gap: 14 }}>
          <View style={styles.row}><Flame size={56} /><View><RollingNumber value={streak} style={{ color: C.paper, fontSize: 44, fontWeight: '700' }} /><Text style={{ color: '#CBBFAF' }}>ngày liên tục</Text></View></View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {week.map((d) => (
              <View key={d.day} style={{ alignItems: 'center', gap: 4 }}>
                <Text style={{ color: C.mute, fontSize: 11 }}>{['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(d.day + 'T12:00:00').getDay()]}</Text>
                <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: d.frozen ? '#DCEAF2' : d.ok ? C.flame : 'transparent', borderWidth: d.ok ? 0 : 2, borderColor: C.flame }}>
                  <Text style={{ color: d.frozen ? '#1E5A7A' : '#FFF6EE', fontWeight: '700' }}>{d.frozen ? '*' : d.ok ? '✓' : ''}</Text>
                </View>
              </View>
            ))}
          </View>
          <View style={{ gap: 8 }}>
            <Btn kind="soft" block title={`Đóng băng hôm qua (${profile?.streak_freezes ?? 0})`} onPress={async () => { const { data } = await supabase().rpc('use_freeze'); setMsg(data ? 'Đã dùng 1 lượt đóng băng.' : 'Hôm qua không cần hoặc đã hết lượt.'); refresh(); load(); }} />
            {!isPro && <Btn kind="gold" block title="Nhận 1 lượt qua quảng cáo" onPress={async () => { const r = await showRewarded(uid!, 'freeze'); setMsg(r === 'earned' ? 'Nhận 1 lượt đóng băng (tối đa 1 mỗi tuần).' : 'Chưa nhận được thưởng.'); setTimeout(refresh, 2500); }} />}
          </View>
        </View>
        <T style={styles.h2}>Chuỗi đôi</T>
        <View style={styles.box}>
          {pairs.length === 0 && <T style={styles.muted}>Chưa có chuỗi đôi. Mời một người bạn bên dưới.</T>}
          {pairs.map((p) => (
            <View key={p.id} style={[styles.row, { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.paper2 }]}>
              <Seal ch={p.partner.seal_char} size={40} />
              <View style={{ flex: 1 }}><T style={{ fontWeight: '700' }}>{p.partner.display_name}</T>
                <T style={{ fontSize: 12, color: p.today ? C.teal : C.warn }}>{p.status === 'pending' ? (p.incoming ? 'Mời bạn giữ chuỗi đôi' : 'Đang chờ') : p.today ? 'Đã học hôm nay' : 'Chưa học hôm nay'}</T></View>
              <View style={styles.row}><Flame size={16} /><T style={{ fontWeight: '700', color: C.seal }}>{p.days}</T></View>
              {p.incoming && <Btn title="Nhận" onPress={async () => { await supabase().from('pair_streaks').update({ status: 'active', started_on: vnToday() }).eq('id', p.id); load(); }} />}
              {p.status === 'active' && !p.today && <Btn title={nudged.has(p.partner.id) ? 'Đã nhắc' : 'Nhắc'} disabled={nudged.has(p.partner.id)} onPress={async () => {
                tap(); await nudge(uid!, p.partner.id, 'pair'); setNudged(new Set([...nudged, p.partner.id]));
              }} />}
            </View>
          ))}
          <View style={[styles.row, { marginTop: 10 }]}>
            <TextInput style={[styles.input, { flex: 1 }]} value={handle} onChangeText={setHandle} placeholder="@tên người dùng" autoCapitalize="none" />
            <Btn kind="dark" title="Mời" onPress={async () => {
              const { data: p } = await supabase().from('profiles').select('id').eq('handle', handle.replace('@', '').trim()).maybeSingle();
              if (!p) { setMsg('Không tìm thấy người dùng này.'); return; }
              const { error } = await supabase().from('pair_streaks').insert({ user_a: uid, user_b: p.id });
              setMsg(error ? 'Đã có chuỗi đôi với người này.' : 'Đã gửi lời mời.'); setHandle(''); load();
            }} />
          </View>
        </View>
        {!!msg && <T style={styles.muted}>{msg}</T>}
        <T style={styles.h2}>Mốc thưởng</T>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {STREAK_MILESTONES.map((m) => {
            const got = streak >= m.days;
            return (
              <View key={m.days} style={{ alignItems: 'center', gap: 4, width: '24%' }}>
                <View style={{ width: 52, height: 52, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: got ? C.seal : C.paper2, borderWidth: got ? 0 : 2, borderStyle: 'dashed', borderColor: '#C9BCA8' }}>
                  <Text style={{ fontFamily: 'serif', fontSize: 22, fontWeight: '700', color: got ? '#FFF6EE' : '#B7AA97' }}>{m.glyph}</Text>
                </View>
                <T style={{ fontSize: 12, fontWeight: '700' }}>{m.days} ngày</T>
                <T style={{ fontSize: 11, color: C.ink3, textAlign: 'center' }}>{m.reward}</T>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
