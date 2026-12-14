import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { WantedItem } from './types.ts';
import { SNOOZE_MS, visibleWanted } from './wanted.ts';

const w = (query: string, over: Partial<WantedItem> = {}): WantedItem => ({ query, createdAt: 1, ...over });

test('visibleWanted: 접어 둔 동안만 숨겨요', () => {
  const now = 10 * SNOOZE_MS;
  const items = [w('이불', { snoozedUntil: now + 1 }), w('담요', { snoozedUntil: now - 1 }), w('랜턴')];
  assert.deepEqual(visibleWanted(items, now).map((x) => x.query), ['담요', '랜턴']);
});
