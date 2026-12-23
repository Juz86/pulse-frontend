import type { CapacitorConfig } from '@capacitor/cli';

// Pulse Preview is deliberately opt-in. It is only used by the local Android
// debug variant and reaches the Chromebook development server through
// `adb reverse`; releases always use bundled, HTTPS-only web assets.
const pulsePreview = process.env.PULSE_PREVIEW === 'true';

const config: CapacitorConfig = {
  appId: 'com.pulsemessenger.chat',
  appName: 'Pulse',
  webDir: 'build',
  loggingBehavior: 'none',
  server: pulsePreview
    ? {
        url: 'http://localhost:3000',
        cleartext: true,
      }
    : {
        cleartext: false,
      },
  android: {
    webContentsDebuggingEnabled: pulsePreview,
  },
};

export default config;
