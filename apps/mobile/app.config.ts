import type { ConfigContext, ExpoConfig } from 'expo/config';

// Extends app.json with secrets read from the environment (never commit keys).
// AdMob: Google's own test app ids until the real ones are set, so a test build never serves real ads.
const ADMOB_TEST = { ios: 'ca-app-pub-3940256099942544~1458002511', android: 'ca-app-pub-3940256099942544~3347511713' };
type Plugin = NonNullable<ExpoConfig['plugins']>[number];
const withAdmobIds = (p: Plugin): Plugin =>
  Array.isArray(p) && p[0] === 'react-native-google-mobile-ads'
    ? [p[0], { iosAppId: process.env.ADMOB_IOS_APP_ID || ADMOB_TEST.ios, androidAppId: process.env.ADMOB_ANDROID_APP_ID || ADMOB_TEST.android }]
    : p;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  plugins: [
    ...(config.plugins ?? []).map(withAdmobIds),
    ['react-native-maps', { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY ?? '' }],
    // Only "while using the app": no background location, so the "Always" texts are left out.
    ['expo-location', { locationWhenInUsePermission: 'Xiu dùng vị trí khi bạn ghim biển hiệu lên Bản đồ chữ hoặc tìm biển hiệu gần bạn.', locationAlwaysAndWhenInUsePermission: false, locationAlwaysPermission: false }],
    ['expo-notifications', { color: '#B8321F' }],
  ],
  extra: { ...(config.extra ?? {}), eas: { ...(config.extra?.eas ?? {}), projectId: process.env.EAS_PROJECT_ID ?? config.extra?.eas?.projectId } },
});
