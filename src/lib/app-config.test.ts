import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// 스토어 빌드(네이티브)는 tagger.ts의 fetch('/api/tag')를 이 origin 기준으로 보내요.
// 빠지거나 바뀌면 출시 앱에서 AI 태그가 조용히 실패해요 (#102).
test('expo-router 플러그인 origin이 배포 서버를 가리켜요', () => {
  const app = JSON.parse(readFileSync(new URL('../../app.json', import.meta.url), 'utf8'));
  const plugins: unknown[] = app.expo.plugins;
  const router = plugins.find((p) => Array.isArray(p) && p[0] === 'expo-router') as
    | [string, { origin?: string }]
    | undefined;
  assert.ok(router, 'expo-router 플러그인에 옵션 객체가 있어야 해요');
  assert.equal(router[1].origin, 'https://stash-finder.expo.app');
  assert.ok(!plugins.includes('expo-router'), 'expo-router가 두 번 들어가면 안 돼요');
});
