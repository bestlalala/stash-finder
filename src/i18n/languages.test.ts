import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pickLanguage } from './languages.ts';

test('only enabled languages are picked', () => {
  assert.equal(pickLanguage(['en'], 'system', ['ko']), 'ko');
  assert.equal(pickLanguage(['en'], 'en', ['ko']), 'ko');
});

test('follows the device language order when enabled', () => {
  assert.equal(pickLanguage(['ja', 'en', 'ko'], 'system', ['ko', 'en']), 'en');
  assert.equal(pickLanguage(['KO'], 'system', ['ko', 'en']), 'ko');
});

test('a direct choice beats the device language', () => {
  assert.equal(pickLanguage(['ko'], 'en', ['ko', 'en']), 'en');
});

test('unsupported devices fall back to English when it is on', () => {
  assert.equal(pickLanguage(['ja', null], 'system', ['ko', 'en']), 'en');
  assert.equal(pickLanguage([], 'system', ['ko']), 'ko');
});
