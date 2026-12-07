const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// The web build is only used to preview screens in a browser. Native-only modules are stubbed there.
const WEB_STUBS = ['react-native-maps', 'react-native-google-mobile-ads', 'react-native-purchases', '@react-native-community/datetimepicker', 'expo-notifications'];
const upstream = config.resolver.resolveRequest;
config.resolver.resolveRequest = (ctx, name, platform) => {
  if (platform === 'web' && WEB_STUBS.some((m) => name === m || name.startsWith(m + '/'))) {
    return { type: 'sourceFile', filePath: path.join(__dirname, 'preview/native-stub.js') };
  }
  return (upstream ?? ctx.resolveRequest)(ctx, name, platform);
};

module.exports = config;
