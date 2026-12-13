import assert from 'node:assert/strict';
import { test } from 'node:test';

import { splitPlace } from './place-text.ts';

test('splitPlace: 마지막 칸을 따로 떼어요', () => {
  assert.deepEqual(splitPlace('안방 › 서랍장 › 2단 왼쪽'), { path: '안방 › 서랍장', last: '2단 왼쪽' });
  assert.deepEqual(splitPlace('안방 › 붙박이장'), { path: '안방', last: '붙박이장' });
});

test('splitPlace: 한 덩어리면 그대로, 비어 있으면 null', () => {
  assert.deepEqual(splitPlace('창고'), { path: '', last: '창고' });
  assert.equal(splitPlace('   '), null);
  // 손으로 적은 예전 위치는 구분자가 없을 수 있어요
  assert.deepEqual(splitPlace(' 베란다 >  큰 상자 '), { path: '', last: '베란다 >  큰 상자' });
});
