import { defineConfig, devices } from '@playwright/test';

/**
 * 웹 E2E. `npx expo export --platform web`로 만든 dist를 `expo serve`로 띄우고 휴대폰 크기 크롬으로 눌러 봐요.
 * 카메라는 크롬 가짜 카메라를 써요. AI는 온보딩에서 끄고 시작해서 서버(/api/tag)를 부르지 않아요.
 * 로컬: `npm run test:e2e` (export까지 해요) · 실패 화면: `npx playwright show-report`
 */
const PORT = 8090;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    permissions: ['camera'],
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    launchOptions: {
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
    },
  },
  projects: [
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 7'] },
    },
  ],
  webServer: {
    command: `npx expo serve --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
