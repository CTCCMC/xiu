import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuthProvider, useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';

SplashScreen.preventAutoHideAsync();

function Gate() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  useEffect(() => {
    if (loading) return;
    SplashScreen.hideAsync();
    const inLogin = segments[0] === 'dang-nhap';
    if (!session && !inLogin) router.replace('/dang-nhap');
    if (session && inLogin) router.replace('/');
  }, [session, loading, segments, router]);
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.paper }, animation: 'slide_from_right' }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="dang-nhap" options={{ animation: 'fade' }} />
      <Stack.Screen name="hoc/[hanzi]" />
      <Stack.Screen name="cau-nho/[id]" />
      <Stack.Screen name="chuoi" />
      <Stack.Screen name="thu-phong" />
      <Stack.Screen name="pro" options={{ presentation: 'modal' }} />
      <Stack.Screen name="lop/index" />
      <Stack.Screen name="lop/[slug]" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
