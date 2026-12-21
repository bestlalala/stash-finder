import assert from 'node:assert/strict';
import { test } from 'node:test';

import { categoriesOf, guessPlaces, learnedRecord, similarNames, toChoseong, toJamo } from './guess.ts';
import type { StashRecord } from './types.ts';

let seq = 0;
const rec = (over: Partial<StashRecord>): StashRecord => ({
  id: `r${++seq}`,
  itemPhotoUri: null,
  locationPhotoUri: null,
  tags: [],
  memo: '',
  location: '',
  status: 'complete',
  createdAt: 1_000,
  confirmedAt: null,
  ...over,
});

test('toJamo · toChoseong: 한글을 자모와 초성으로 풀어요', () => {
  assert.equal(toJamo('이불'), 'ㅇㅣㅂㅜㄹ');
  assert.equal(toChoseong('겨울 이불'), 'ㄱㅇ ㅇㅂ');
  assert.equal(toJamo('fan'), 'fan');
});

test('categoriesOf: 검색어의 물건 종류를 찾아요', () => {
  assert.deepEqual(categoriesOf('수영복'), ['summer-clothes']);
  assert.ok(categoriesOf('롱패딩').includes('winter-clothes'));
  assert.ok(categoriesOf('아기 내복').includes('kids'));
  assert.deepEqual(categoriesOf('뭔지 모를 것'), []);
});

test('categoriesOf: 비슷하지만 다른 낱말에 잘못 걸리지 않아요', () => {
  assert.ok(!categoriesOf('아이패드').includes('bedding'));
  assert.ok(!categoriesOf('카시트').includes('bedding'));
  assert.ok(!categoriesOf('키보드').includes('sports'));
  assert.ok(!categoriesOf('립스틱').includes('camping'));
  // 한 글자 낱말은 정확히 같을 때만
  assert.deepEqual(categoriesOf('약'), ['medicine']);
  assert.ok(!categoriesOf('약도').includes('medicine'));
});

test('similarNames: 자모 한 글자 오타를 바로잡아요', () => {
  const records = [rec({ tags: ['이불'] }), rec({ tags: ['선풍기'] })];
  assert.deepEqual(similarNames(records, '이볼'), ['이불']);
  assert.deepEqual(similarNames(records, '섬풍기'), ['선풍기']);
});

test('similarNames: 띄어 쓴 이름의 낱말에도 맞춰요', () => {
  const records = [rec({ tags: ['겨울 이불'] })];
  assert.deepEqual(similarNames(records, '이볼'), ['겨울 이불']);
});

test('similarNames: 초성으로 찾아요', () => {
  const records = [rec({ tags: ['겨울 이불'] }), rec({ tags: ['선풍기'] })];
  assert.deepEqual(similarNames(records, 'ㅅㅍㄱ'), ['선풍기']);
  assert.deepEqual(similarNames(records, 'ㅇㅂ'), ['겨울 이불']);
});

test('similarNames: 너무 짧거나 동떨어진 말은 제안하지 않아요', () => {
  const records = [rec({ tags: ['곳'] }), rec({ tags: ['선풍기'] })];
  assert.deepEqual(similarNames(records, '옷'), []);
  assert.deepEqual(similarNames(records, '캠핑의자'), []);
});

test('guessPlaces: 같은 종류가 많이 모인 자리부터 알려줘요', () => {
  const records = [
    rec({ tags: ['래시가드'], location: '안방 › 서랍장 › 3단', spotId: 's1', cellId: 'd3' }),
    rec({ tags: ['반바지'], location: '안방 › 서랍장 › 3단', spotId: 's1', cellId: 'd3' }),
    rec({ tags: ['비치타월'], location: '베란다 › 선반', spotId: 's2', cellId: null }),
    rec({ tags: ['겨울 이불'], location: '안방 › 붙박이장', spotId: 's3', cellId: null }),
  ];
  const g = guessPlaces(records, '수영복');
  assert.deepEqual(g.categories, ['summer-clothes']);
  assert.equal(g.places.length, 2);
  assert.equal(g.places[0].location, '안방 › 서랍장 › 3단');
  assert.equal(g.places[0].reason, '여름옷 2개 · 래시가드, 반바지');
  assert.equal(g.places[0].spotId, 's1');
  assert.equal(g.places[0].cellId, 'd3');
  assert.equal(g.places[1].location, '베란다 › 선반');
});

test('guessPlaces: 핀이 없는 예전 기록은 위치 글자로 묶고, 위치 미정은 빼요', () => {
  const records = [
    rec({ tags: ['텐트'], location: '창고' }),
    rec({ tags: ['랜턴'], location: '창고 ' }),
    rec({ tags: ['버너'], location: '' }),
  ];
  const g = guessPlaces(records, '침낭');
  assert.equal(g.places.length, 1);
  assert.equal(g.places[0].records.length, 2);
});

test('guessPlaces: 메모에 적은 물건도 종류로 쳐요', () => {
  const records = [rec({ tags: ['리빙박스'], memo: '패딩, 목도리', location: '드레스룸 › 선반' })];
  const g = guessPlaces(records, '장갑');
  assert.equal(g.places[0]?.location, '드레스룸 › 선반');
});

test('guessPlaces: 꺼내 쓰고 안 넣은 같은 종류 물건을 최근 순서로 알려줘요', () => {
  const records = [
    rec({ tags: ['래시가드'], location: '안방 › 서랍장', takenOutAt: 5_000 }),
    rec({ tags: ['반바지'], location: '안방 › 서랍장', takenOutAt: 9_000 }),
    rec({ tags: ['드라이버'], location: '창고', takenOutAt: 9_500 }),
  ];
  const g = guessPlaces(records, '수영복');
  assert.deepEqual(g.takenOut.map((r) => r.tags[0]), ['반바지', '래시가드']);
  // 꺼내 쓰는 중이어도 원래 자리는 그 종류를 두는 곳이에요
  assert.equal(g.places[0].location, '안방 › 서랍장');
});

test('guessPlaces: "아니에요"를 누른 자리는 빼요', () => {
  const records = [
    rec({ tags: ['래시가드'], location: '안방 › 서랍장', spotId: 's1' }),
    rec({ tags: ['반바지'], location: '베란다', spotId: 's2' }),
  ];
  const first = guessPlaces(records, '수영복').places[0];
  const again = guessPlaces(records, '수영복', [first.key]);
  assert.ok(again.places.every((p) => p.key !== first.key));
  assert.equal(again.places.length, 1);
});

test('guessPlaces: 종류를 모르는 검색어나 아직 안 끝난 기록은 추측하지 않아요', () => {
  const records = [rec({ tags: ['래시가드'], location: '안방', status: 'pending_location' })];
  assert.deepEqual(guessPlaces(records, '수영복').places, []);
  assert.deepEqual(guessPlaces(records, '알 수 없는 물건'), { categories: [], places: [], takenOut: [] });
});

test('learnedRecord: 확인한 자리에 검색어 이름으로 기록을 만들어요', () => {
  const r = learnedRecord(' 수영복 ', { location: '안방 › 서랍장', spotId: 's1', cellId: 'd3' }, 42);
  assert.deepEqual(r, {
    tags: ['수영복'],
    location: '안방 › 서랍장',
    spotId: 's1',
    cellId: 'd3',
    status: 'complete',
    createdAt: 42,
    confirmedAt: 42,
  });
});
