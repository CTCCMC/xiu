import type { MiniCard, Post } from '@xiu/core';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { useAuth } from '@/lib/auth';
import { gradeItem } from '@/lib/data';
import { addTagsToReviews, hanziIn, toggleToneVote } from '@/lib/more';
import { C } from '@/lib/theme';
import { scoreReading, type ReadAlong } from '@/lib/tone';
import { Btn, T, tap } from '@/ui';

const MARK = ['', 'ˉ', 'ˊ', 'ˇ', 'ˋ', '·'];

export function ToneCurve({ curve, height = 56, color = C.seal }: { curve?: number[]; height?: number; color?: string }) {
  if (!curve?.length) return null;
  const w = 300, segs: string[] = [];
  let d = '';
  curve.forEach((v, i) => {
    const x = (i / (curve.length - 1)) * w, y = height - 6 - v * (height - 12);
    if (v < 0) { if (d) segs.push(d); d = ''; return; }
    d += (d ? ' L ' : 'M ') + x.toFixed(1) + ' ' + y.toFixed(1);
  });
  if (d) segs.push(d);
  return (
    <Svg viewBox={`0 0 ${w} ${height}`} width="100%" height={height}>
      {[0.25, 0.5, 0.75].map((g) => <Line key={g} x1={0} x2={w} y1={height * g} y2={height * g} stroke={C.mute} strokeOpacity={0.25} />)}
      {segs.map((p, i) => <Path key={i} d={p} fill="none" stroke={color} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />)}
    </Svg>
  );
}

export function TagBar({ post, dark }: { post: Post; dark?: boolean }) {
  const { session, isPro } = useAuth();
  const [msg, setMsg] = useState('');
  if (!post.tags?.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
      {post.tags.map((h) => (
        <Pressable key={h} onPress={() => router.push(`/hoc/${encodeURIComponent(h)}`)} style={{ backgroundColor: dark ? '#3A3129' : C.paper2, borderRadius: 999, paddingHorizontal: 10, height: 32, justifyContent: 'center' }}>
          <Text style={{ fontSize: 18, fontFamily: 'serif', color: dark ? '#F6F1E7' : C.ink }}>{h}</Text>
        </Pressable>
      ))}
      {session && (
        <Pressable onPress={async () => {
          tap();
          const r = await addTagsToReviews(session.user.id, isPro, post.tags!);
          setMsg(r.added ? `+${r.added} chữ vào ôn tập` : r.skipped ? 'Hết lượt chữ mới hôm nay' : 'Đã học rồi');
        }} style={{ backgroundColor: C.ink, borderRadius: 999, paddingHorizontal: 14, height: 32, justifyContent: 'center' }}>
          <Text style={{ color: '#F6F1E7', fontWeight: '700' }}>Ôn</Text>
        </Pressable>
      )}
      {!!msg && <Text style={{ color: dark ? '#cbbfaf' : C.ink3, fontSize: 12 }}>{msg}</Text>}
    </View>
  );
}

export function ReadAlongButton({ text }: { text: string }) {
  const rec = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const st = useAudioRecorderState(rec);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<ReadAlong | null>(null);
  const [err, setErr] = useState('');
  if (!hanziIn(text).length) return null;
  async function start() {
    setRes(null); setErr('');
    if (!(await requestRecordingPermissionsAsync()).granted) return;
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await rec.prepareToRecordAsync(); rec.record();
  }
  async function stop() {
    await rec.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    if (!rec.uri) return;
    setBusy(true);
    try { const r = await scoreReading(rec.uri, text); setRes(r); if (!r) setErr('Chưa nghe rõ.'); } catch { setErr('Chưa nghe rõ, đọc to và chậm hơn chút nhé.'); }
    setBusy(false);
  }
  return (
    <View style={{ gap: 8 }}>
      {st.isRecording ? <Btn title="■ Dừng và chấm" onPress={stop} /> : <Btn kind="soft" title={busy ? 'Đang chấm thanh...' : '🎙 Đọc cùng'} disabled={busy} onPress={start} />}
      {!!err && <T style={{ color: C.ink3, fontSize: 13 }}>{err}</T>}
      {res && (
        <View style={{ backgroundColor: C.card, borderRadius: 14, padding: 12, gap: 8 }}>
          <T style={{ fontWeight: '700' }}>Thanh điệu đúng {res.score}%</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {res.chars.map((c, i) => (
              <View key={i} style={{ alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, backgroundColor: res.perSyllable[i] ? C.tealSoft : C.sealSoft }}>
                <T han style={{ fontSize: 22 }}>{c}</T>
                <T style={{ fontSize: 11 }}>cần {MARK[res.expected[i]]} · bạn {MARK[res.detected[i] ?? 5]}</T>
              </View>
            ))}
          </View>
          <T style={{ fontSize: 11, color: C.ink3 }}>Bản thử nghiệm: máy chấm theo đường cao độ.</T>
        </View>
      )}
    </View>
  );
}

export function ToneVote({ post, on, onChange }: { post: Post; on: boolean; onChange: (v: boolean) => void }) {
  const { session } = useAuth();
  if (post.kind !== 'voice' || !session || session.user.id === post.author_id) return null;
  return (
    <Pressable onPress={async () => { tap(); onChange(!on); await toggleToneVote(session.user.id, post.id, on); }}
      style={{ alignSelf: 'flex-start', backgroundColor: on ? C.ink : C.paper2, borderRadius: 999, paddingHorizontal: 14, height: 36, justifyContent: 'center' }}>
      <Text style={{ color: on ? C.paper : C.ink, fontWeight: '700' }}>Chuẩn thanh {(post.tone_count ?? 0) + (on ? 1 : 0)}</Text>
    </Pressable>
  );
}

export function MiniLesson({ cards }: { cards: MiniCard[] }) {
  const { session } = useAuth();
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  if (i >= cards.length) return (
    <View style={{ alignItems: 'center', gap: 8, padding: 12 }}>
      <T style={{ fontSize: 22, fontWeight: '700' }}>Xong bài mini!</T>
      <T>Đúng {right}/{cards.length} câu. Các chữ đã vào lịch ôn.</T>
      <Btn kind="soft" title="Làm lại" onPress={() => { setI(0); setPick(null); setRight(0); }} />
    </View>
  );
  const c = cards[i];
  return (
    <View style={{ gap: 10 }}>
      <T style={{ color: C.ink3 }}>Bài mini · {i + 1}/{cards.length}</T>
      <T han style={{ fontSize: 64, textAlign: 'center' }}>{c.hanzi}</T>
      <T style={{ fontWeight: '700', textAlign: 'center' }}>{c.question}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {c.options.map((o, k) => {
          const bg = pick == null ? C.card : k === c.answer ? C.teal : k === pick ? C.seal : C.card;
          return (
            <Pressable key={k} disabled={pick != null} onPress={() => {
              setPick(k); const ok = k === c.answer; tap(ok ? 'success' : 'warn'); if (ok) setRight((r) => r + 1);
              if (session) gradeItem(session.user.id, 'char', c.hanzi, ok ? 3 : 1, { mode: 'mini', correct: ok }).catch(() => {});
            }} style={{ width: '48%', minHeight: 52, borderRadius: 14, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', padding: 8 }}>
              <Text style={{ color: bg === C.card ? C.ink : '#fff', fontWeight: '600', textAlign: 'center' }}>{o}</Text>
            </Pressable>
          );
        })}
      </View>
      {pick != null && (<>{!!c.explain && <T>{c.explain}</T>}<Btn title="Tiếp" onPress={() => { setI(i + 1); setPick(null); }} /></>)}
    </View>
  );
}
