import type { ConfigContext, ExpoConfig } from 'expo/config';

// Extends app.json with secrets read from the environment (never commit keys).
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  plugins: [
    ...(config.plugins ?? []),
    ['react-native-maps', { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY ?? '' }],
    ['expo-location', { locationWhenInUsePermission: 'Xiu dùng vị trí khi bạn ghim biển hiệu lên Bản đồ chữ hoặc tìm biển hiệu gần bạn.' }],
    ['expo-notifications', { color: '#B8321F' }],
  ],
  extra: { ...(config.extra ?? {}), eas: { ...(config.extra?.eas ?? {}), projectId: process.env.EAS_PROJECT_ID ?? config.extra?.eas?.projectId } },
});
