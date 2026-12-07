import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { supabase } from './supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Asks for permission once and stores this device's Expo push token. Silent on simulators and Expo Go. */
export async function registerPush(uid: string) {
  if (!Device.isDevice) return;
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'Xiu', importance: AndroidImportance.DEFAULT });
  const cur = await Notifications.getPermissionsAsync();
  let granted = cur.granted || cur.ios?.status === IosAuthorizationStatus.PROVISIONAL;
  if (!granted) granted = (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return;
  const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
  if (!projectId) return;
  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await supabase().from('push_tokens').upsert({ token, user_id: uid, platform: Platform.OS === 'ios' ? 'ios' : 'android', updated_at: new Date().toISOString() });
  } catch { /* offline or no EAS project yet: try again next launch */ }
}

/** Opens the screen a tapped notification points at. */
export function usePushNavigation() {
  const last = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = last?.notification?.request?.content?.data?.url;
    if (typeof url === 'string' && last?.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
      router.push(url as never);
      Notifications.clearLastNotificationResponse();
    }
  }, [last]);
}
