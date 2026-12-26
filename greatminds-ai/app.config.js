const { publicConfig, protectPublicEnvironment } = require('./scripts/supabase-config.cjs');

module.exports = ({ config }) => {
  protectPublicEnvironment(process.env);
  const androidPackage = process.env.ANDROID_APPLICATION_ID?.trim();
  if (androidPackage && !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(androidPackage))
    throw new Error('ANDROID_APPLICATION_ID must be the approved Android package name.');
  if (process.env.EAS_BUILD_PLATFORM === 'android' && !androidPackage)
    throw new Error('Set ANDROID_APPLICATION_ID for the Android build.');
  return {
    ...config,
    android: { ...config.android, ...(androidPackage && { package: androidPackage }) },
    extra: { ...config.extra, supabase: publicConfig(process.env),
      ...(process.env.EAS_PROJECT_ID && { eas: { projectId: process.env.EAS_PROJECT_ID } }) },
    web: process.env.GREATMINDS_QUIZ_WEB === '1' ? { ...config.web, output: 'single' } : config.web,
  };
};
