import assert from 'node:assert/strict';
import { test } from 'node:test';

import { scaleFont } from './text-scale.ts';

test('scaleFont: 보통 크기면 스타일을 그대로 둬요', () => {
  assert.equal(scaleFont({ fontSize: 13 }, 1), null);
});

test('scaleFont: 적힌 fontSize·lineHeight만 키워요', () => {
  assert.deepEqual(scaleFont({ fontSize: 13, lineHeight: 19 }, 1.2), { fontSize: 16, lineHeight: 23 });
  assert.deepEqual(scaleFont({ fontSize: 12 }, 1.2), { fontSize: 14 });
  // 크기를 적지 않은 글자는 바깥 글자 크기를 물려받으니 건드리지 않아요
  assert.equal(scaleFont({}, 1.2), null);
  assert.equal(scaleFont(null, 1.2), null);
});
