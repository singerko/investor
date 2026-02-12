import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.singer.investor',
  appName: 'Investor',
  webDir: 'dist',
  server: {
    cleartext: true,
    allowNavigation: ['*']
  }
};

export default config;
