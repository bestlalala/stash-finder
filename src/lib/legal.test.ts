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
  assert.match(text, /저장하지 않습니다/);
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

test('privacyDoc: 국외 이전마다 연락처·보유 기간과 거부 방법을 적어요 (#111)', () => {
  const text = JSON.stringify(privacyDoc());
  for (const who of ['Anthropic PBC', 'Supabase Pte. Ltd.', '650 Industries']) assert.match(text, new RegExp(who));
  assert.match(text, /privacy@anthropic\.com/);
  assert.match(text, /privacy@supabase\.com/);
  assert.match(text, /30일 이내에 삭제합니다/);
  assert.match(text, /거부하는 방법과 효과/);
});

test('privacyDoc: 보호책임자·접근 권한·구제 기관·백업을 적어요 (#111)', () => {
  const doc = privacyDoc();
  const text = JSON.stringify(doc);
  assert.ok(doc.sections.some((s) => s.title.includes('개인정보 보호책임자')));
  assert.match(text, /카메라 \(선택\)/);
  assert.match(text, /사진 \(선택\)/);
  assert.match(text, /1833-6972/);
  assert.match(text, /백업 파일/);
  assert.doesNotMatch(text, /백업 기능이 없어서/);
  if (!LEGAL_INFO.privacyOfficer) assert.match(text, new RegExp(`성명: ${LEGAL_PLACEHOLDER}`));
});

test('privacyDoc: 무료 출시 중엔 광고·결제를 하지 않는다고 적어요', () => {
  assert.match(JSON.stringify(privacyDoc()), /광고를 표시하지 않으며 결제도 받지 않습니다/);
});

test('약관·방침은 -합니다체로 써요 (해요체 문장이 없어요)', () => {
  for (const doc of [privacyDoc(), termsDoc(30)]) {
    const text = JSON.stringify(doc);
    assert.doesNotMatch(text, /(어요|아요|해요|에요|예요|세요|게요)[.,"]/);
  }
});
