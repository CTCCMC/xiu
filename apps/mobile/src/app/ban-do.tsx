import type { Post } from '@xiu/core';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import MapView, { Marker, type Region } from 'react-native-maps';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MAP_PLACES, mapPosts } from '@/lib/more';
import { C } from '@/lib/theme';
import { Btn, T, tap } from '@/ui';

const region = (p: (typeof MAP_PLACES)[number]): Region => {
  const d = 360 / 2 ** p.zoom;
  return { latitude: p.lat, longitude: p.lng, latitudeDelta: d, longitudeDelta: d };
};

export default function SignMap() {
  const map = useRef<MapView>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [sel, setSel] = useState<Post | null>(null);

  async function refresh(r: Region) {
    setPosts(await mapPosts({ s: r.latitude - r.latitudeDelta / 2, n: r.latitude + r.latitudeDelta / 2, w: r.longitude - r.longitudeDelta / 2, e: r.longitude + r.longitudeDelta / 2 }));
  }
  useEffect(() => { refresh(region(MAP_PLACES[0])); }, []);

  return (
    <View style={{ flex: 1 }}>
      <MapView ref={map} style={{ flex: 1 }} initialRegion={region(MAP_PLACES[0])} onRegionChangeComplete={refresh} showsUserLocation>
        {posts.filter((p) => p.lat != null && p.lng != null).map((p) => (
          <Marker key={p.id} coordinate={{ latitude: p.lat!, longitude: p.lng! }} onPress={() => { tap(); setSel(p); }} tracksViewChanges={false}>
            <View style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: C.seal, borderWidth: 2, borderColor: '#FFF6EE', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#FFF6EE', fontSize: 20, fontFamily: 'serif' }}>{p.tags?.[0] ?? p.hanzi ?? '字'}</Text>
            </View>
          </Marker>
        ))}
      </MapView>
      <SafeAreaView edges={['top']} style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 8 }}>
          <Pressable onPress={() => router.back()} style={{ backgroundColor: C.card, borderRadius: 20, paddingHorizontal: 14, height: 40, justifyContent: 'center' }}><Text>←</Text></Pressable>
          <Text style={{ fontSize: 20, fontWeight: '800', flex: 1, color: C.ink }}>Bản đồ chữ</Text>
          <Pressable onPress={() => router.push({ pathname: '/viet', params: { kind: 'photo', ghim: '1' } })} style={{ backgroundColor: C.seal, borderRadius: 20, paddingHorizontal: 14, height: 40, justifyContent: 'center' }}><Text style={{ color: '#FFF6EE', fontWeight: '700' }}>Ghim</Text></Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, padding: 12 }}>
          {MAP_PLACES.map((p) => (
            <Pressable key={p.name} onPress={() => map.current?.animateToRegion(region(p), 500)} style={{ backgroundColor: C.card, borderRadius: 999, paddingHorizontal: 12, height: 34, justifyContent: 'center' }}><Text>{p.name}</Text></Pressable>
          ))}
          <Pressable onPress={async () => {
            if ((await Location.requestForegroundPermissionsAsync()).status !== 'granted') return;
            const g = await Location.getCurrentPositionAsync({});
            map.current?.animateToRegion({ latitude: g.coords.latitude, longitude: g.coords.longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 500);
          }} style={{ backgroundColor: C.ink, borderRadius: 999, paddingHorizontal: 12, height: 34, justifyContent: 'center' }}><Text style={{ color: C.paper }}>Gần tôi</Text></Pressable>
        </ScrollView>
      </SafeAreaView>
      {sel && (
        <Animated.View entering={SlideInDown.springify().damping(16)} style={{ position: 'absolute', left: 12, right: 12, bottom: 28, backgroundColor: C.card, borderRadius: 20, padding: 14, gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {sel.media?.[0]?.url && <Image source={{ uri: sel.media[0].url }} style={{ width: 96, height: 96, borderRadius: 12 }} />}
            <View style={{ flex: 1, gap: 4 }}>
              <T style={{ fontWeight: '800' }}>{sel.place ?? 'Biển hiệu'}{sel.city ? `, ${sel.city}` : ''}</T>
              {!!sel.body && <T numberOfLines={2} style={{ color: C.ink3 }}>{sel.body}</T>}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {sel.tags?.map((h) => <Pressable key={h} onPress={() => router.push(`/hoc/${encodeURIComponent(h)}`)} style={{ backgroundColor: C.paper2, borderRadius: 999, paddingHorizontal: 10, height: 30, justifyContent: 'center' }}><Text style={{ fontSize: 18, fontFamily: 'serif' }}>{h}</Text></Pressable>)}
              </View>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn kind="dark" title={`♥ ${sel.like_count} · Xem bài`} onPress={() => router.push(`/cau-nho/${sel.id}`)} style={{ flex: 1 }} />
            <Btn kind="soft" title="Đóng" onPress={() => setSel(null)} />
          </View>
        </Animated.View>
      )}
      {!posts.length && !sel && <View style={{ position: 'absolute', bottom: 40, left: 20, right: 20, backgroundColor: C.card, borderRadius: 16, padding: 14 }}><T>Chưa có ai ghim ở đây. Chụp một biển hiệu chữ Hán và ghim nhé!</T></View>}
    </View>
  );
}
