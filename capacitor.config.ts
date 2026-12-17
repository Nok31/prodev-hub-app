
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'cl.prodev.hubmobile',
  appName: 'ProDev Hub',
  webDir: 'out',
  android: {
    adjustMarginsForEdgeToEdge: 'force',
  },
  server: {
    androidScheme: 'https',
    hostname: 'app.hub.prodev.cl',
  },
};

export default config;
