import type { Post } from '@xiu/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Linking, Platform, Pressable, Share, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { comments as loadComments, getPost, myLikes, report, toggleLike, usePost as adoptPost } from '@/lib/data';
import { supabase, WEB_ORIGIN } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { PostMedia } from '@/ui/media';
import { ToneVote } from '@/ui/extras';
import { Btn, Chip, Seal, T, styles, tap } from '@/ui';

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const uid = session?.user.id;
  const [post, setPost] = useState<Post | null>(null);
  const [toneOn, setToneOn] = useState(false);
  const [liked, setLiked] = useState(false);
  const [list, setList] = useState<Awaited<ReturnType<typeof loadComments>>>([]);
  const [body, setBody] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    (async () => {
      setPost(await getPost(id));
      setList(await loadComments(id));
      if (uid) setLiked((await myLikes(uid, [id])).has(id));
    })();
  }, [id, uid]);

  if (!post) return <SafeAreaView style={styles.screen} />;

  const header = (
    <View style={{ gap: 12, paddingBottom: 12 }}>
      <View style={styles.row}>
        <Pressable onPress={() => router.back()} hitSlop={12}><T style={{ fontSize: 22 }}>‹</T></Pressable>
        <Seal ch={post.author?.seal_char ?? '学'} size={36} />
        <T style={{ fontWeight: '700', flex: 1 }}>@{post.author?.handle}</T>
        {uid && uid !== post.author_id && <Btn kind="dark" title="Theo dõi" onPress={async () => { await supabase().from('follows').insert({ follower: uid, followee: post.author_id }); setNote('Đã theo dõi'); }} />}
      </View>
      <View style={[styles.box, styles.row, { alignItems: 'flex-start' }]}>
        {post.hanzi && <T han style={{ fontSize: 64 }}>{post.hanzi}</T>}
        <View style={{ flex: 1, gap: 8 }}>
          {post.lines?.length ? <T style={{ fontSize: 22, fontStyle: 'italic', lineHeight: 30 }}>{post.lines[0]}{'\n'}{post.lines[1]}</T> : post.body ? <T style={{ fontSize: 17, lineHeight: 25 }}>{post.body}</T> : null}
          <PostMedia post={post} />
          <ToneVote post={post} on={toneOn} onChange={setToneOn} />
          {post.url && <Pressable onPress={() => Linking.openURL(post.url!)}><Chip text="Mở link ↗" tone="teal" /></Pressable>}
          {post.is_lucbat && <Chip text="Chuẩn lục bát" tone="teal" />}
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Btn kind={liked ? 'primary' : 'soft'} title={`${liked ? 'Đã thích' : 'Thích'} ${post.like_count}`} onPress={async () => {
          if (!uid) return;
          tap(); setLiked(!liked); setPost({ ...post, like_count: post.like_count + (liked ? -1 : 1) });
          await toggleLike(uid, post.id, liked);
        }} />
        <Btn kind="soft" title="Chia sẻ" onPress={() => Share.share({ message: `${post.lines?.join('\n') ?? post.body ?? ''}\n${WEB_ORIGIN}/cau-nho/${post.id}` })} />
        {post.hanzi && uid && <Btn kind="soft" title="Dùng câu này" onPress={async () => { await adoptPost(uid, post); setNote('Đã đặt làm câu nhớ của bạn'); }} />}
        {post.hanzi && <Btn kind="soft" title="Viết phiên bản" onPress={() => router.push({ pathname: '/viet', params: { chu: post.hanzi!, remix: post.id } })} />}
        {uid && uid !== post.author_id && <Btn kind="soft" title="Báo cáo" onPress={async () => { await report(uid, 'post', post.id, 'user_report'); setNote('Đã báo cáo, cảm ơn bạn.'); }} />}
      </View>
      {!!note && <T style={styles.muted}>{note}</T>}
      <T style={styles.h2}>{list.length} bình luận</T>
    </View>
  );

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <FlatList data={list} keyExtractor={(c) => c.id} ListHeaderComponent={header} contentContainerStyle={{ padding: 18 }}
          renderItem={({ item }) => (
            <View style={[styles.row, { alignItems: 'flex-start', paddingVertical: 8 }]}>
              <Seal ch={item.author?.seal_char ?? '学'} size={30} />
              <View style={{ flex: 1 }}><T style={{ fontWeight: '700', fontSize: 13 }}>@{item.author?.handle}</T><T>{item.body}</T></View>
            </View>
          )} />
        <View style={[styles.row, { padding: 12, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.card }]}>
          <TextInput style={[styles.input, { flex: 1 }]} value={body} onChangeText={setBody} placeholder="Viết bình luận" maxLength={1000} />
          <Btn title="Gửi" disabled={!body.trim()} onPress={async () => {
            if (!uid) return;
            await supabase().from('comments').insert({ post_id: id, author_id: uid, body: body.trim() });
            setBody(''); setList(await loadComments(id));
          }} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
