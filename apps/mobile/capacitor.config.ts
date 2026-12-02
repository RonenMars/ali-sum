import type { CapacitorConfig } from '@capacitor/cli';
import { existsSync } from 'node:fs';
import path from 'node:path';

// Precedence: shell env > apps/mobile/.env > repo-root .env (loadEnvFile never overrides).
for (const file of [path.join(__dirname, '.env'), path.join(__dirname, '..', '..', '.env')]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const config: CapacitorConfig = {
  appId: 'com.alisum.app',
  appName: 'Ali-Sum',
  webDir: 'www',
  server: {
    url: process.env.ALI_SUM_API_BASE || 'https://ali-sum.vercel.app',
    cleartext: false,
  },
};

export default config;
