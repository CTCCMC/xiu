import type { Character, PostKind } from '@xiu/core';
import { checkLucBat, isLucBat } from '@xiu/core';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { charMap, requestModeration, uploadMedia } from '@/lib/data';
import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { Btn, Chip, T, styles } from '@/ui';

const KINDS: [PostKind, string][] = [['poem', 'Thơ'], ['text', 'Văn'], ['photo', 'Ảnh'], ['video', 'Video'], ['voice', 'Giọng'], ['link', 'Link']];

function VoiceRec({ onDone }: { onDone: (uri: string) => void }) {
  const rec = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const st = useAudioRecorderState(rec);
  useEffect(() => { if (st.isRecording && st.durationMillis >= 60000) stop(); }, [st.durationMillis]); // eslint-disable-line react-hooks/exhaustive-deps
  async function start() {
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) return;
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await rec.prepareToRecordAsync();
    rec.record();
  }
  async function stop() {
    await rec.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    if (rec.uri) onDone(rec.uri);
  }
  return st.isRecording
    ? <Btn title={`■ Dừng (${Math.floor(st.durationMillis / 1000)}s)`} onPress={stop} />
    : <Btn kind="dark" title="● Ghi âm (tối đa 60 giây)" onPress={start} />;
}

export default function Compose() {
  const params = useLocalSearchParams<{ chu?: string; remix?: string }>();
  const { session } = useAuth();
  const uid = session?.user.id;
  const [hanzi, setHanzi] = useState(params.chu ?? '');
  const [ch, setCh] = useState<Character | null>(null);
  const [kind, setKind] = useState<PostKind>('poem');
  const [l1, setL1] = useState('');
  const [l2, setL2] = useState('');
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [voiceUri, setVoiceUri] = useState<string | null>(null);
  const voicePlayer = useAudioPlayer(voiceUri ?? undefined);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => { if (params.chu) setHanzi(params.chu); }, [params.chu]);
  useEffect(() => { charMap().then((m) => setCh(m.get(hanzi.trim()) ?? null)); }, [hanzi]);

  const soundCues = useMemo(() => (ch?.scene ? [ch.scene.person, ch.scene.spot, ch.scene.place].filter(Boolean).map((x) => String(x).split(' (')[0]) : []), [ch]);
  const meaningCues = useMemo(() => (ch?.meaning ? ch.meaning.split(' / ').slice(0, 2).map((x) => x.replace(/\(.*?\)/g, '').trim()) : []), [ch]);
  const checks = checkLucBat(l1, l2, soundCues, meaningCues);
  const ready = kind === 'poem' ? (l1 + l2).trim().length > 0 : kind === 'text' ? text.trim().length > 0 : kind === 'photo' || kind === 'video' ? !!photo : kind === 'voice' ? !!voiceUri : /^https?:\/\//.test(url.trim());

  async function post() {
    if (!uid || !ready) return;
    setBusy(true); setErr('');
    try {
      const media: { url: string; caption?: string }[] = [];
      const uri = kind === 'voice' ? voiceUri : (kind === 'photo' || kind === 'video') ? photo?.uri : null;
      if (uri) {
        const type = kind === 'voice' ? 'audio/mp4' : photo?.mimeType ?? (kind === 'video' ? 'video/mp4' : 'image/jpeg');
        const body = await (await fetch(uri)).arrayBuffer();
        if (body.byteLength > 100 * 1024 * 1024) throw new Error('Tệp tối đa 100 MB');
        media.push({ url: await uploadMedia(uid, body, type, kind === 'voice' ? 'm4a' : type.split('/')[1] ?? 'bin'), caption });
      }
      const { data, error } = await supabase().from('posts').insert({
        author_id: uid, hanzi: ch?.hanzi ?? null, kind,
        lines: kind === 'poem' ? [l1.trim(), l2.trim()] : null,
        body: kind === 'text' ? text.trim() : kind === 'poem' ? null : caption || null,
        url: kind === 'link' ? url.trim() : null, media, remix_of: params.remix || null,
        is_lucbat: kind === 'poem' && isLucBat(l1, l2),
      }).select('id').single();
      if (error) throw error;
      requestModeration(data.id);
      setL1(''); setL2(''); setText(''); setUrl(''); setCaption(''); setPhoto(null);
      router.push(`/cau-nho/${data.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Không đăng được');
    }
    setBusy(false);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 18, gap: 12 }} keyboardShouldPersistTaps="handled">
          <View style={styles.row}><T style={[styles.h1, { flex: 1 }]}>Viết câu nhớ</T><Btn title={busy ? '...' : 'Đăng'} disabled={!ready || busy} onPress={post} /></View>
          <View style={[styles.box, styles.row]}>
            <TextInput value={hanzi} onChangeText={(t) => setHanzi(t.trim())} maxLength={2} placeholder="字" style={[styles.input, { width: 70, height: 64, fontSize: 34, textAlign: 'center', fontFamily: 'serif' }]} />
            <View style={{ flex: 1, gap: 6 }}>
              {ch ? <><T><Text style={{ fontWeight: '700' }}>{ch.pinyin}</Text> · {ch.hanviet} · {ch.meaning?.split(' / ')[0]}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{soundCues.map((s) => <Chip key={s} text={s} tone="seal" />)}{ch.components.map((c) => <Chip key={c.glyph} text={`${c.glyph} ${c.name ?? ''}`} />)}</View></>
                : <T style={styles.muted}>Nhập một chữ HSK để có gợi ý âm và bộ phận.</T>}
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {KINDS.map(([k, l]) => (
              <Pressable key={k} onPress={() => { setKind(k); setPhoto(null); }} style={{ flex: 1, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: kind === k ? C.ink : C.paper2 }}>
                <Text style={{ fontWeight: '700', color: kind === k ? C.paper : C.ink }}>{l}</Text>
              </Pressable>
            ))}
          </View>
          {kind === 'poem' && (
            <>
              <T style={styles.muted}>Câu 6 chữ: người, thanh, nơi</T>
              <TextInput style={[styles.input, { fontStyle: 'italic', fontSize: 19 }]} value={l1} onChangeText={setL1} />
              <T style={styles.muted}>Câu 8 chữ: bộ phận và nghĩa</T>
              <TextInput style={[styles.input, { fontStyle: 'italic', fontSize: 19 }]} value={l2} onChangeText={setL2} />
              <View style={[styles.box, { gap: 6 }]}>
                <T style={{ fontWeight: '700', fontSize: 13 }}>Gợi ý lục bát · không bắt buộc</T>
                {checks.map((c) => <T key={c.key} style={{ fontSize: 13, color: c.ok ? C.ink : C.ink3 }}>{c.ok ? '✓' : '·'}  {c.label}</T>)}
              </View>
            </>
          )}
          {kind === 'text' && <TextInput multiline maxLength={500} style={[styles.input, { height: 160, paddingTop: 12, textAlignVertical: 'top' }]} value={text} onChangeText={setText} placeholder="Chuyện, câu đùa, mẹo, so sánh..." />}
          {kind === 'voice' && (
            <>
              <VoiceRec onDone={setVoiceUri} />
              {voiceUri && <Btn kind="soft" title="▶ Nghe lại" onPress={() => { voicePlayer.seekTo(0); voicePlayer.play(); }} />}
              <TextInput style={styles.input} value={caption} onChangeText={setCaption} placeholder="Bạn đọc câu gì? Ví dụ: 你好吗 nǐ hǎo ma" />
            </>
          )}
          {(kind === 'photo' || kind === 'video') && (
            <>
              {photo && kind === 'photo' ? <Image source={{ uri: photo.uri }} style={{ width: '100%', aspectRatio: 1, borderRadius: 16 }} /> : null}
              {photo && kind === 'video' ? <T style={{ color: C.ink3 }}>Đã chọn video, {Math.round((photo.duration ?? 0) / 1000)} giây</T> : null}
              <Btn kind="soft" title={photo ? 'Chọn lại' : kind === 'photo' ? 'Chọn ảnh' : 'Chọn hoặc quay video'} onPress={async () => {
                const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: [kind === 'photo' ? 'images' : 'videos'], quality: 0.8, videoMaxDuration: 90 });
                if (!r.canceled) setPhoto(r.assets[0]);
              }} />
              <TextInput style={styles.input} value={caption} onChangeText={setCaption} placeholder="Chú thích" />
            </>
          )}
          {kind === 'link' && (
            <>
              <TextInput style={styles.input} value={url} onChangeText={setUrl} placeholder="https://... TikTok, YouTube, bài hát" autoCapitalize="none" keyboardType="url" />
              <TextInput style={styles.input} value={caption} onChangeText={setCaption} placeholder="Vì sao link này giúp nhớ?" />
            </>
          )}
          {!!err && <Chip text={err} tone="seal" />}
          <T style={[styles.muted, { fontSize: 12, lineHeight: 18 }]}>Mọi dạng đều được thích, bình luận và tính điểm Sáng tác. Câu được thích nhiều nhất tuần được xem xét làm câu mặc định (+50).</T>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
