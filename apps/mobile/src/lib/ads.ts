import { Platform } from 'react-native';

// Rewarded ads (AdMob). The reward is granted on the server by AdMob's server-side verification callback
// (web /api/admob-ssv), never by the app, so it cannot be faked. Free users only, max 5 a day.
const UNIT_IOS = process.env.EXPO_PUBLIC_ADMOB_REWARDED_IOS;
const UNIT_ANDROID = process.env.EXPO_PUBLIC_ADMOB_REWARDED_ANDROID;

export type Reward = 'new5' | 'freeze' | 'retry' | 'unlock24h' | 'feedback';

export async function showRewarded(userId: string, reward: Reward): Promise<'earned' | 'closed' | 'unavailable'> {
  if (Platform.OS === 'web') return 'unavailable';
  let mod: typeof import('react-native-google-mobile-ads');
  try {
    mod = await import('react-native-google-mobile-ads');
  } catch {
    return 'unavailable';
  }
  const { RewardedAd, RewardedAdEventType, AdEventType, TestIds } = mod;
  const unit = (Platform.OS === 'ios' ? UNIT_IOS : UNIT_ANDROID) || TestIds.REWARDED;
  const ad = RewardedAd.createForAdRequest(unit, {
    requestNonPersonalizedAdsOnly: true,
    serverSideVerificationOptions: { userId, customData: reward },
  });
  return new Promise((resolve) => {
    let earned = false;
    const offs = [
      ad.addAdEventListener(RewardedAdEventType.LOADED, () => ad.show().catch(() => resolve('unavailable'))),
      ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => { earned = true; }),
      ad.addAdEventListener(AdEventType.CLOSED, () => { offs.forEach((o) => o()); resolve(earned ? 'earned' : 'closed'); }),
      ad.addAdEventListener(AdEventType.ERROR, () => { offs.forEach((o) => o()); resolve('unavailable'); }),
    ];
    ad.load();
  });
}
