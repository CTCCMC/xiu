import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Share, Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { type QuizState, nextLive, quizAnswer, quizClock, quizJoin, quizState } from '@/lib/more';
import { WEB_ORIGIN } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { Btn, ScreenHeader, Seal, T, tap } from '@/ui';
import { RollingNumber } from '@/ui/motion';
import { clockColour } from '@xiu/core';

const fmt = (d: Date) => d.toLocaleString('vi-VN', { weekday: 'long', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });

export default function LiveQuiz() {
  const { session } = useAuth();
  const [room, setRoom] = useState<string | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { nextLive().then(setNext); }, []);

  async function join(practice: boolean) {
    setMsg('');
    const r = await quizJoin(practice);
    if (r.room) setRoom(r.room);
    else if (r.error === 'not_open') setMsg(`Phòng mở trước giờ thi 15 phút. Hẹn bạn ${fmt(new Date(r.starts_at!))}.`);
    else setMsg('Trận tuần này đã bắt đầu quá 2 phút. Thử phòng luyện nhé.');
  }

  if (room && session) return <Room room={room} uid={session.user.id} onLeave={() => setRoom(null)} />;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.ink }}>
      <ScrollView contentContainerStyle={{ padding: 22, gap: 14 }}>
        <ScreenHeader dark title="Phòng thi Live" sub="Đấu nhanh chữ Hán với cả nước mỗi tối Chủ nhật." />
        <Text style={{ color: C.gold, fontWeight: '700' }}>Tối Chủ nhật, 20:00</Text>
        <Text style={{ color: C.paper, fontSize: 20, fontWeight: '700' }}>30 câu, 10 phút, tối đa 50 người một phòng</Text>
        <Text style={{ color: '#cbbfaf', lineHeight: 22 }}>Mỗi câu 15 giây. Đúng và nhanh thì điểm cao hơn. Mỗi câu đúng ở trận tuần được +2 điểm Bảng vàng.</Text>
        {next && <Text style={{ color: C.paper }}>Trận tới: <Text style={{ fontWeight: '800' }}>{fmt(new Date(next))}</Text></Text>}
        <Btn size="lg" title="Vào trận tuần" onPress={() => join(false)} />
        <Btn size="lg" kind="soft" title="Phòng luyện" onPress={() => join(true)} />
        <Text style={{ color: '#cbbfaf', fontSize: 13 }}>Phòng luyện mở bất cứ lúc nào, bắt đầu sau 20 giây.</Text>
        {!!msg && <Text style={{ color: C.gold }}>{msg}</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

function Room({ room, uid, onLeave }: { room: string; uid: string; onLeave: () => void }) {
  const [s, setS] = useState<QuizState | null>(null);
  const [offset, setOffset] = useState(0);
  const [, tick] = useState(0);
  const [picked, setPicked] = useState<{ idx: number; choice: number } | null>(null);
  const busy = useRef(false);
  const lastPhase = useRef('');

  const load = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const t0 = Date.now();
    const st = await quizState(room).catch(() => null);
    busy.current = false;
    if (!st) return;
    setOffset(new Date(st.now).getTime() - (t0 + Date.now()) / 2);
    if (st.phase + st.idx !== lastPhase.current && st.phase === 'reveal') tap(st.my_points ? 'success' : 'warn');
    lastPhase.current = st.phase + st.idx;
    setS(st);
  }, [room]);

  useEffect(() => {
    load();
    const a = setInterval(load, 1000);
    const b = setInterval(() => tick((x) => x + 1), 250);
    return () => { clearInterval(a); clearInterval(b); };
  }, [load]);

  if (!s) return <SafeAreaView style={{ flex: 1, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' }}><T>Đang vào phòng...</T></SafeAreaView>;
  const clock = quizClock(s, offset);
  const myChoice = s.my_choice ?? (picked?.idx === s.idx ? picked.choice : null);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T style={{ color: C.ink3 }}>{s.kind === 'weekly' ? 'Trận tuần' : 'Phòng luyện'} · {s.players} người</T>
          {s.me && <T style={{ fontWeight: '700', color: C.teal }}>{s.me.score} điểm · hạng {s.me.rank}</T>}
        </View>

        {s.phase === 'lobby' && (
          <View style={{ alignItems: 'center', padding: 40, gap: 6, backgroundColor: C.card, borderRadius: 20 }}>
            <T style={{ color: C.ink3 }}>Bắt đầu sau</T>
            <T style={{ fontSize: 72, fontWeight: '800' }}>{Math.ceil(clock.left) > 60 ? `${Math.floor(clock.left / 60)}:${String(Math.ceil(clock.left) % 60).padStart(2, '0')}` : Math.ceil(clock.left)}</T>
            <T style={{ color: C.ink3 }}>{s.count} câu · 15 giây mỗi câu</T>
          </View>
        )}

        {(s.phase === 'question' || s.phase === 'reveal') && s.question && (
          <Animated.View key={s.idx} entering={ZoomIn.springify().damping(14)} style={{ backgroundColor: C.card, borderRadius: 20, padding: 18, gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T style={{ color: C.ink3 }}>Câu {s.idx + 1}/{s.count}</T>
              <T style={{ fontWeight: '800', color: s.phase === 'question' ? clockColour(clock.left / 15) : C.ink }}>{s.phase === 'question' ? `${Math.ceil(clock.left)}s` : 'Đáp án'}</T>
            </View>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: C.paper2 }}>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: clockColour(clock.left / 15), width: `${s.phase === 'question' ? (clock.left / 15) * 100 : 0}%` }} />
            </View>
            <T han style={{ fontSize: 96, textAlign: 'center' }}>{s.question.hanzi}</T>
            <T style={{ fontSize: 20, fontWeight: '700', textAlign: 'center' }}>{s.question.prompt}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {s.question.options.map((o, i) => {
                const right = s.phase === 'reveal' && s.answer === i;
                const wrong = s.phase === 'reveal' && myChoice === i && s.answer !== i;
                const bg = right ? C.teal : wrong ? C.seal : myChoice === i ? C.ink : C.paper2;
                return (
                  <Pressable key={i} disabled={s.phase !== 'question' || myChoice != null} onPress={async () => { tap(); setPicked({ idx: s.idx, choice: i }); await quizAnswer(room, s.idx, i); load(); }}
                    style={{ width: '48%', height: 64, borderRadius: 16, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', padding: 6 }}>
                    <Text style={{ fontSize: 17, fontWeight: '700', color: bg === C.paper2 ? C.ink : '#fff', textAlign: 'center' }}>{o}</Text>
                  </Pressable>
                );
              })}
            </View>
            {s.phase === 'reveal' && <Animated.Text entering={FadeIn} style={{ textAlign: 'center', fontWeight: '800', fontSize: 18, color: s.my_points ? C.teal : C.ink3 }}>{s.my_points ? `+${s.my_points} điểm` : myChoice == null ? 'Bạn chưa trả lời câu này' : 'Chưa đúng, câu sau nhé'}</Animated.Text>}
          </Animated.View>
        )}

        {s.phase === 'done' && (
          <View style={{ backgroundColor: C.card, borderRadius: 20, padding: 20, gap: 10, alignItems: 'center' }}>
            <T style={{ fontSize: 28, fontWeight: '800' }}>Hết giờ!</T>
            {s.me && <T style={{ fontSize: 17, textAlign: 'center' }}>Bạn hạng {s.me.rank} với {s.me.score} điểm, đúng {s.me.correct}/{s.count} câu.</T>}
            <Btn title="Khoe kết quả" onPress={() => Share.share({ message: `Mình vừa hạng ${s.me?.rank} Phòng thi Live trên Xiu, đúng ${s.me?.correct}/${s.count} câu. Chủ nhật này đấu không? ${WEB_ORIGIN}/phong-thi` })} />
            <Btn kind="soft" title="Rời phòng" onPress={onLeave} />
          </View>
        )}

        <View style={{ backgroundColor: C.card, borderRadius: 20, padding: 14, gap: 4 }}>
          <T style={{ fontWeight: '800' }}>Bảng xếp hạng</T>
          {s.board.map((b, i) => (
            <View key={b.user_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5 }}>
              <T style={{ width: 22, textAlign: 'right', color: C.ink3 }}>{i + 1}</T>
              <Seal ch={b.seal_char} size={28} />
              <T numberOfLines={1} style={{ flex: 1, fontWeight: b.user_id === uid ? '800' : '400' }}>{b.display_name}</T>
              <RollingNumber value={b.score} style={{ fontWeight: '700', fontSize: 15, color: C.ink }} />
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
