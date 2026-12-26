
const {
  publicConfig,
  protectPublicEnvironment
} = require('./scripts/supabase-config.cjs');

module.exports = ({ config }) => {
  protectPublicEnvironment(process.env);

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
      supabase: publicConfig(process.env),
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
