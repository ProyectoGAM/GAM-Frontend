import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'dev.huevossanjose.gam',
  appName: 'GAM',
  webDir: 'www',
  android: {
    allowMixedContent: process.env['GAM_ANDROID_ALLOW_HTTP'] === 'true',
  },
  plugins: {
    Keyboard: {
      resizeOnFullScreen: true,
    },
  },
};

export default config;
