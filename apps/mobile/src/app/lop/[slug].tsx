import { formatVnd } from '@xiu/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { gradeItem } from '@/lib/data';
import { buyClassInApp } from '@/lib/purchases';
import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { Btn, Chip, T, styles } from '@/ui';

interface Cls { id: string; title: string; description: string | null; price_vnd: number; price_iap_vnd: number | null; iap_product_id: string | null; creator_id: string }
interface Lesson { id: string; position: number; title: string; is_trial: boolean }
interface Media { video_url: string | null; transcript: string | null; cards: { front: string; pinyin?: string; back: string }[] }

function Player({ src }: { src: string }) {
  const player = useVideoPlayer(src, (p) => { p.play(); });
  return <VideoView player={player} style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 14, backgroundColor: '#000' }} />;
}

export default function ClassScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { session } = useAuth();
  const uid = session?.user.id;
  const [c, setC] = useState<Cls | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [owned, setOwned] = useState(false);
  const [open, setOpen] = useState<{ lesson: Lesson; media: Media; src: string | null } | null>(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    (async () => {
      const sb = supabase();
      const { data } = await sb.from('classes').select('id, title, description, price_vnd, price_iap_vnd, iap_product_id, creator_id').eq('slug', slug).maybeSingle();
      setC(data as Cls | null);
      if (!data) return;
      const { data: ls } = await sb.from('class_lessons').select('id, position, title, is_trial').eq('class_id', data.id).order('position');
      setLessons((ls ?? []) as Lesson[]);
      if (uid) {
        const { data: e } = await sb.from('enrollments').select('class_id').eq('class_id', data.id).eq('user_id', uid).maybeSingle();
        setOwned(!!e || data.creator_id === uid);
      }
    })();
  }, [slug, uid]);

  async function openLesson(l: Lesson) {
    const sb = supabase();
    const { data } = await sb.rpc('lesson_media', { lesson: l.id });
    const media = (data?.[0] ?? null) as Media | null;
    if (!media) { setMsg('Bài này cần mua lớp.'); return; }
    let src: string | null = media.video_url;
    if (src && !/^https?:/.test(src)) src = (await sb.storage.from('class-media').createSignedUrl(src, 3600)).data?.signedUrl ?? null;
    setOpen({ lesson: l, media, src });
  }

  if (!c) return <SafeAreaView style={styles.screen} />;
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 12 }}>
        <Pressable onPress={() => router.back()} hitSlop={12}><T style={{ fontSize: 22 }}>‹</T></Pressable>
        <T style={styles.h1}>{c.title}</T>
        {c.description && <T style={{ color: C.ink2, lineHeight: 22 }}>{c.description}</T>}
        {open && (
          <View style={{ gap: 10 }}>
            <T style={styles.h2}>{open.lesson.title}</T>
            {open.src ? <Player src={open.src} /> : <T style={styles.muted}>Video đang được xử lý.</T>}
            {open.media.transcript && <View style={styles.box}><T style={{ lineHeight: 22 }}>{open.media.transcript}</T></View>}
            {open.media.cards.length > 0 && <Btn title={`Thêm ${open.media.cards.length} thẻ vào ôn tập`} onPress={async () => {
              for (let i = 0; i < open.media.cards.length; i++) await gradeItem(uid!, 'class', `${open.lesson.id}:${i}`, 3, { mode: 'class' });
              setMsg('Đã thêm thẻ vào ôn tập.');
            }} />}
          </View>
        )}
        {lessons.map((l) => {
          const can = owned || l.is_trial;
          return (
            <Pressable key={l.id} disabled={!can} onPress={() => openLesson(l)} style={[styles.box, styles.row, { opacity: can ? 1 : 0.6 }]}>
              <T style={{ width: 26, fontWeight: '700', color: C.ink3 }}>{String(l.position).padStart(2, '0')}</T>
              <T style={{ flex: 1, fontWeight: '600' }}>{l.title}</T>
              <Chip text={owned ? 'Học' : l.is_trial ? 'Học thử' : 'Khoá'} tone={can ? 'teal' : 'plain'} />
            </Pressable>
          );
        })}
        {!owned && c.iap_product_id && (
          <Btn title={`Mua lớp ${formatVnd(c.price_iap_vnd ?? c.price_vnd)}`} onPress={async () => {
            const ok = await buyClassInApp(c.iap_product_id!);
            setMsg(ok ? 'Đang mở lớp, chờ vài giây.' : 'Chưa hoàn tất giao dịch.');
            if (ok) setTimeout(async () => {
              const { data: e } = await supabase().from('enrollments').select('class_id').eq('class_id', c.id).eq('user_id', uid).maybeSingle();
              setOwned(!!e);
            }, 3000);
          }} />
        )}
        {!!msg && <Text style={{ color: C.ink2 }}>{msg}</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}
