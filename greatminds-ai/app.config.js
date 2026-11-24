// The local quiz server serves a single-page Expo export behind its private port.
module.exports = ({ config }) => process.env.GREATMINDS_QUIZ_WEB === '1'
  ? { ...config, web: { ...config.web, output: 'single' } }
  : config;
