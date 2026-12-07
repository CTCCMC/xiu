import type { Character, PostKind } from '@xiu/core';
import { checkLucBat, isLucBat } from '@xiu/core';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { hanziIn } from '@/lib/more';
import { curveOf } from '@/lib/tone';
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
  const params = useLocalSearchParams<{ chu?: string; remix?: string; kind?: string; ghim?: string }>();
  const { session } = useAuth();
  const uid = session?.user.id;
  const [hanzi, setHanzi] = useState(params.chu ?? '');
  const [ch, setCh] = useState<Character | null>(null);
  const [kind, setKind] = useState<PostKind>('poem');
  const [photos, setPhotos] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [tagText, setTagText] = useState('');
  const [pin, setPin] = useState(false);
  const [place, setPlace] = useState('');
  const [city, setCity] = useState('');
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  useEffect(() => { if (params.kind) setKind(params.kind as PostKind); if (params.ghim === '1') setPin(true); }, [params.kind, params.ghim]);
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
  const ready = kind === 'poem' ? (l1 + l2).trim().length > 0 : kind === 'text' ? text.trim().length > 0 : kind === 'photo' ? photos.length > 0 && (!pin || !!geo) : kind === 'video' ? !!photo : kind === 'voice' ? !!voiceUri : /^https?:\/\//.test(url.trim());

  async function post() {
    if (!uid || !ready) return;
    setBusy(true); setErr('');
    try {
      const media: { url: string; caption?: string }[] = [];
      if (kind === 'photo') {
        for (const [i, a] of photos.slice(0, 10).entries()) {
          const type = a.mimeType ?? 'image/jpeg';
          const body = await (await fetch(a.uri)).arrayBuffer();
          media.push({ url: await uploadMedia(uid, body, type, type.split('/')[1] ?? 'jpg'), caption: i === 0 ? caption : undefined });
        }
      }
      const uri = kind === 'voice' ? voiceUri : kind === 'video' ? photo?.uri : null;
      if (uri) {
        const type = kind === 'voice' ? 'audio/mp4' : photo?.mimeType ?? (kind === 'video' ? 'video/mp4' : 'image/jpeg');
        const body = await (await fetch(uri)).arrayBuffer();
        if (body.byteLength > 100 * 1024 * 1024) throw new Error('Tệp tối đa 100 MB');
        const curve = kind === 'voice' ? await curveOf(uri).catch(() => undefined) : undefined;
        media.push({ url: await uploadMedia(uid, body, type, kind === 'voice' ? 'm4a' : type.split('/')[1] ?? 'bin'), caption, ...(curve?.length ? { curve } : {}) });
      }
      const { data, error } = await supabase().from('posts').insert({
        author_id: uid, hanzi: ch?.hanzi ?? null, kind,
        lines: kind === 'poem' ? [l1.trim(), l2.trim()] : null,
        body: kind === 'text' ? text.trim() : kind === 'poem' ? null : caption || null,
        url: kind === 'link' ? url.trim() : null, media, remix_of: params.remix || null,
        is_lucbat: kind === 'poem' && isLucBat(l1, l2),
        tags: hanziIn(tagText + (kind === 'poem' ? '' : caption)),
        ...(kind === 'photo' && pin && geo ? { lat: Math.round(geo.lat * 1e4) / 1e4, lng: Math.round(geo.lng * 1e4) / 1e4, place: place.trim() || null, city: city.trim() || null } : {}),
      }).select('id').single();
      if (error) throw error;
      requestModeration(data.id);
      setL1(''); setL2(''); setText(''); setUrl(''); setCaption(''); setPhoto(null); setPhotos([]); setTagText(''); setPin(false); setGeo(null);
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
          {kind === 'photo' && (
            <>
              {photos.length > 0 && (
                <ScrollView horizontal contentContainerStyle={{ gap: 6 }}>
                  {photos.map((a) => <Image key={a.uri} source={{ uri: a.uri }} style={{ width: 96, height: 96, borderRadius: 12 }} />)}
                </ScrollView>
              )}
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Btn kind="soft" title={photos.length ? 'Chọn lại' : 'Chọn ảnh (tối đa 10)'} onPress={async () => {
                  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsMultipleSelection: true, selectionLimit: 10 });
                  if (!r.canceled) setPhotos(r.assets.slice(0, 10));
                }} />
                <Btn kind="soft" title="Chụp" onPress={async () => {
                  if (!(await ImagePicker.requestCameraPermissionsAsync()).granted) return;
                  const r = await ImagePicker.launchCameraAsync({ quality: 0.8 });
                  if (!r.canceled) setPhotos([...photos, ...r.assets].slice(0, 10));
                }} />
              </View>
              <TextInput style={styles.input} value={caption} onChangeText={setCaption} placeholder="Chú thích: biển hiệu, thực đơn, ghi chú tay..." />
              <Pressable onPress={() => setPin(!pin)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: C.ink, backgroundColor: pin ? C.ink : 'transparent' }} />
                <T>Ghim lên Bản đồ chữ</T>
              </Pressable>
              {pin && (
                <View style={{ backgroundColor: C.card, borderRadius: 14, padding: 12, gap: 8 }}>
                  <Btn kind="dark" title={geo ? '✓ Đã có vị trí' : 'Dùng vị trí hiện tại'} onPress={async () => {
                    if ((await Location.requestForegroundPermissionsAsync()).status !== 'granted') { setErr('Cần quyền vị trí để ghim'); return; }
                    const g = await Location.getCurrentPositionAsync({});
                    setGeo({ lat: g.coords.latitude, lng: g.coords.longitude });
                  }} />
                  <TextInput style={styles.input} maxLength={80} value={place} onChangeText={setPlace} placeholder="Tên chỗ, ví dụ Chùa Bà Thiên Hậu" />
                  <TextInput style={styles.input} maxLength={40} value={city} onChangeText={setCity} placeholder="Thành phố" />
                  <T style={{ color: C.ink3, fontSize: 12 }}>Vị trí làm tròn khoảng 10 mét. Chỉ ghim nơi công cộng, không ghim nhà riêng.</T>
                </View>
              )}
            </>
          )}
          {kind === 'video' && (
            <>
              {photo ? <T style={{ color: C.ink3 }}>Đã chọn video, {Math.round((photo.duration ?? 0) / 1000)} giây</T> : null}
              <Btn kind="soft" title={photo ? 'Chọn lại' : 'Chọn hoặc quay video'} onPress={async () => {
                const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], quality: 0.8, videoMaxDuration: 90 });
                if (!r.canceled) setPhoto(r.assets[0]);
              }} />
              <TextInput style={styles.input} value={caption} onChangeText={setCaption} placeholder="Chú thích video" />
            </>
          )}
          {kind !== 'poem' && kind !== 'link' && (
            <View style={{ gap: 4 }}>
              <TextInput style={[styles.input, { fontSize: 20 }]} value={tagText} onChangeText={setTagText} placeholder="Chữ trong bài, ví dụ 饭店" />
              <T style={{ color: C.ink3, fontSize: 12 }}>Người xem bấm chữ để tra hoặc bấm Ôn. Đã gắn: {hanziIn(tagText + caption).join(' ') || 'chưa có'}</T>
            </View>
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
