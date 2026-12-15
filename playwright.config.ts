import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  timeout: 240_000,
  workers: 1,
  use: {
    baseURL: 'http://localhost:5318',
    permissions: ['camera', 'microphone'],
    launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--mute-audio'] },
  },
  webServer: { command: 'npx vite --port 5318 --strictPort', url: 'http://localhost:5318', timeout: 180_000 },
});
