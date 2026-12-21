import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { buildLicenses, OUTPUT, serialize } from '../../scripts/oss-licenses.mjs';
import { isLicensesPath, licenseRows, missingTextNote, reflowLicense, type OssLicenseData } from './oss-licenses.ts';

const committed = readFileSync(OUTPUT, 'utf8');
const data = JSON.parse(committed) as OssLicenseData;

test('라이선스 목록이 지금 의존성과 같아요 (다르면 npm run licenses로 다시 만들어 커밋)', () => {
  assert.equal(serialize(buildLicenses()), committed);
});

test('주요 패키지(expo, react-native, react)는 직접 쓰는 패키지로 원문과 함께 들어 있어요', () => {
  for (const name of ['expo', 'react-native', 'react']) {
    const p = data.packages.find((x) => x.name === name && x.direct);
    assert.ok(p, `${name}이 없어요`);
    assert.notEqual(p.text, null);
    assert.match(data.texts[p.text!], /Permission is hereby granted|MIT/);
  }
});

test('dev 의존성은 빠져 있어요', () => {
  for (const name of ['eslint', 'eslint-config-expo', '@playwright/test', '@electric-sql/pglite']) {
    assert.equal(data.packages.some((p) => p.name === name), false, `${name}이 들어 있어요`);
  }
});

test('원문 번호가 모두 texts 안을 가리켜요', () => {
  for (const p of data.packages) if (p.text !== null) assert.ok(typeof data.texts[p.text] === 'string', p.name);
});

test('licenseRows: 직접 쓰는 패키지 묶음이 먼저 나와요', () => {
  const rows = licenseRows({
    packages: [
      { name: 'a', version: '1.0.0', license: 'MIT', text: null },
      { name: 'b', version: '2.0.0', license: 'ISC', direct: true, text: 0 },
    ],
    texts: ['ISC'],
  });
  assert.deepEqual(
    rows.map((r) => r.key),
    ['section:direct', 'b@2.0.0', 'section:others', 'a@1.0.0'],
  );
  assert.deepEqual(rows[0], { kind: 'section', key: 'section:direct', title: '앱이 직접 쓰는 패키지', count: 1 });
});

test('missingTextNote: 라이선스 이름과 저작자를 알려줘요', () => {
  assert.equal(
    missingTextNote({ name: 'x', version: '1', license: 'MIT', author: 'Meta', text: null }),
    '이 패키지에는 라이선스 파일이 들어 있지 않아요. MIT 라이선스로 배포돼요. 저작자: Meta.',
  );
  assert.match(missingTextNote({ name: 'x', version: '1', license: 'MIT', author: '650 Industries, Inc.', text: null }), /Inc\.$/);
});

test('reflowLicense: 문단 안 줄바꿈은 붙이고 문단·목록·들여쓰기는 그대로 둬요', () => {
  const src = [
    'MIT License',
    '',
    'Permission is hereby granted, free of charge, to',
    'any person obtaining a copy',
    '',
    'Conditions:',
    '1. Keep this notice.',
    '2. Do not sue.',
    '   indented line',
  ].join('\n');
  assert.equal(
    reflowLicense(src),
    [
      'MIT License',
      '',
      'Permission is hereby granted, free of charge, to any person obtaining a copy',
      '',
      'Conditions:',
      '1. Keep this notice.',
      '2. Do not sue.',
      '   indented line',
    ].join('\n'),
  );
});

test('reflowLicense: 글자는 공백만 바뀌고 빠지지 않아요', () => {
  const squash = (t: string) => t.replace(/\s+/g, '');
  for (const t of data.texts) assert.equal(squash(reflowLicense(t)), squash(t));
});

test('isLicensesPath: 라이선스 화면만 골라내요 (온보딩 예외)', () => {
  assert.equal(isLicensesPath('/licenses'), true);
  assert.equal(isLicensesPath('/licenses/'), true);
  assert.equal(isLicensesPath('/'), false);
  assert.equal(isLicensesPath('/settings'), false);
  assert.equal(isLicensesPath('/licenses-old'), false);
});
