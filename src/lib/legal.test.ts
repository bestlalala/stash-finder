import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isLegalPath, LEGAL_INFO, LEGAL_PLACEHOLDER, legalUrl, privacyDoc, termsDoc } from './legal.ts';

test('legalUrl: 웹 배포 주소의 약관 화면을 가리켜요', () => {
  assert.equal(legalUrl('terms'), 'https://stash-finder.expo.app/terms');
  assert.equal(legalUrl('privacy'), 'https://stash-finder.expo.app/privacy');
});

test('isLegalPath: 약관 화면만 골라내요', () => {
  assert.equal(isLegalPath('/terms'), true);
  assert.equal(isLegalPath('/privacy/'), true);
  assert.equal(isLegalPath('/'), false);
  assert.equal(isLegalPath('/settings'), false);
  assert.equal(isLegalPath('/terms-old'), false);
});

test('privacyDoc: AI 사진 전송과 맡기는 곳을 적어요 (#5)', () => {
  const text = JSON.stringify(privacyDoc());
  assert.match(text, /Anthropic/);
  assert.match(text, /Claude API/);
  assert.match(text, /Supabase/);
  assert.match(text, /저장하지 않아요/);
});

test('termsDoc: 무료 AI 횟수를 넣어요', () => {
  assert.match(JSON.stringify(termsDoc(30)), /한 달에 30번/);
});

test('문서마다 제목과 내용이 있고, 비어 있는 문의처는 안내 문구로 보여요', () => {
  for (const doc of [privacyDoc(), termsDoc(30)]) {
    assert.ok(doc.sections.length > 0);
    for (const sec of doc.sections) {
      assert.ok(sec.title.trim());
      assert.ok(sec.blocks.length > 0);
    }
    const last = JSON.stringify(doc.sections.at(-1));
    if (!LEGAL_INFO.contact) assert.ok(last.includes(LEGAL_PLACEHOLDER));
  }
});
