import assert from 'node:assert/strict';
import { test } from 'node:test';

import { foundLine, ieyo } from './found-text.ts';
import { timeAgo } from './search.ts';

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 15);
const ago = (days: number) => timeAgo(now - days * DAY, now);

test('ieyo: 받침 있으면 이에요, 없으면 예요', () => {
  assert.equal(ieyo('이불'), '이에요');
  assert.equal(ieyo('선풍기'), '예요');
  assert.equal(ieyo('USB'), '이에요');
});

test('foundLine: 넣어둔 기간과 이름을 살려요', () => {
  assert.equal(foundLine('겨울 이불', ago(125)), '찾았다! 4개월 전에 넣어둔 겨울 이불이에요');
  assert.equal(foundLine('선풍기', ago(3)), '찾았다! 3일 전에 넣어둔 선풍기예요');
});

test('foundLine: 오늘 넣었거나 이름이 없어도 자연스러워요', () => {
  assert.equal(foundLine('여권', ago(0)), '찾았다! 오늘 넣어둔 여권이에요');
  assert.equal(foundLine(null, ago(400)), '찾았다! 1년 전에 넣어둔 물건이에요');
});
