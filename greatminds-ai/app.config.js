
const {
  publicConfig,
  protectPublicEnvironment
} = require('./scripts/supabase-config.cjs');

module.exports = ({ config }) => {
  protectPublicEnvironment(process.env);
  const supabase = publicConfig(process.env);
  if (process.env.EAS_BUILD_PROFILE === 'preview') {
    if (!supabase.url?.startsWith('https://')) {
      throw new Error('Configure the HTTPS Supabase URL and public key in the EAS preview environment.');
    }
    const api = URL.parse(process.env.EXPO_PUBLIC_QUIZ_API_URL || '');
    if (!api || api.protocol !== 'https:' || !api.pathname.endsWith('/quiz') ||
        api.username || api.password || api.search || api.hash) {
      throw new Error('Set EXPO_PUBLIC_QUIZ_API_URL to the deployed HTTPS /quiz endpoint for preview.');
    }
    if (process.env.EAS_PROJECT_ID && process.env.EAS_PROJECT_ID !== config.extra?.eas?.projectId) {
      throw new Error('The preview must use the linked GreatMinds EAS project.');
    }
  }

  const androidPackage =
    process.env.ANDROID_APPLICATION_ID?.trim() ||
    config.android?.package;

  const iosBundleIdentifier =
    process.env.IOS_BUNDLE_IDENTIFIER?.trim() ||
    config.ios?.bundleIdentifier;

  if (
    androidPackage &&
    !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(androidPackage)
  ) {
    throw new Error('Invalid Android application ID.');
  }

  if (
    process.env.EAS_BUILD_PLATFORM === 'android' &&
    !androidPackage
  ) {
    throw new Error('Android application ID is missing.');
  }

  if (
    process.env.EAS_BUILD_PLATFORM === 'ios' &&
    !iosBundleIdentifier
  ) {
    throw new Error('iOS bundle identifier is missing.');
  }

  return {
    ...config,

    android: {
      ...config.android,
      package: androidPackage
    },

    ios: {
      ...config.ios,
      bundleIdentifier: iosBundleIdentifier
    },

    extra: {
      ...config.extra,
      supabase,
      ...(process.env.EAS_PROJECT_ID && {
        eas: {
          ...config.extra?.eas,
          projectId: process.env.EAS_PROJECT_ID
        }
      })
    },

    web: process.env.GREATMINDS_QUIZ_WEB === '1'
      ? { ...config.web, output: 'single' }
      : config.web
  };
};
