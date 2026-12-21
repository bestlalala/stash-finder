import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FURNITURE } from './furniture.ts';
import { CATEGORIES, categoriesOf, eul, guessPlaces, isBundleName, learnedRecord, learnIntoBundle, ro, similarNames, toChoseong, toJamo } from './guess.ts';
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
  assert.deepEqual(categoriesOf('수영복'), ['summer-clothes', 'swim']);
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
  assert.deepEqual(g.categories, ['summer-clothes', 'swim']);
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
  assert.deepEqual(guessPlaces(records, '알 수 없는 물건').places, []);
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

test('categoriesOf: 수영 용품·화장품·충전기 같은 묶음 이름도 종류로 알아요', () => {
  assert.ok(categoriesOf('수영용품').includes('swim'));
  assert.ok(categoriesOf('물안경').includes('swim'));
  assert.ok(categoriesOf('화장품').includes('beauty'));
  assert.ok(categoriesOf('선크림').includes('beauty'));
  assert.ok(categoriesOf('충전기').includes('electronics'));
  assert.ok(categoriesOf('C타입 케이블').includes('electronics'));
});

test('isBundleName: 묶어 넣은 이름을 알아봐요', () => {
  assert.equal(isBundleName('수영용품', 'swim'), true);
  assert.equal(isBundleName('수영 용품', 'swim'), true);
  assert.equal(isBundleName('여행 파우치', 'travel'), true);
  assert.equal(isBundleName('충전기', 'electronics'), true);
  assert.equal(isBundleName('화장품', 'beauty'), true);
  // 낱개 물건 이름은 묶음이 아니에요
  assert.equal(isBundleName('물안경', 'swim'), false);
  assert.equal(isBundleName('래시가드', 'summer-clothes'), false);
});

test('ro: 받침에 맞춰 로/으로를 붙여요', () => {
  assert.equal(ro('수영용품'), '으로');
  assert.equal(ro('충전기'), '로');
  assert.equal(ro('여행 가방'), '으로');
  assert.equal(ro('서류 파일'), '로');
  assert.equal(ro('케이블'), '로');
});

test('guessPlaces: 낱개보다 묶어 넣은 자리를 먼저 추천해요', () => {
  const records = [
    rec({ tags: ['래시가드'], location: '안방 › 서랍장 › 3단', spotId: 's1', cellId: 'd3' }),
    rec({ tags: ['반바지'], location: '안방 › 서랍장 › 3단', spotId: 's1', cellId: 'd3' }),
    rec({ tags: ['수영용품'], location: '베란다 › 선반', spotId: 's2', cellId: null }),
  ];
  const g = guessPlaces(records, '물안경');
  assert.equal(g.places[0].location, '베란다 › 선반');
  assert.equal(g.places[0].reason, '‘수영용품’으로 묶어 넣었어요');
  assert.equal(g.places[0].bundle?.tags[0], '수영용품');
  assert.equal(g.places[1].bundle, null);
});

test('guessPlaces: 충전기 묶음에서 케이블을, 화장품 묶음에서 선크림을 찾아요', () => {
  const records = [
    rec({ tags: ['충전기'], location: '거실 › TV장 › 서랍' }),
    rec({ tags: ['화장품'], location: '화장대 › 2단' }),
  ];
  assert.equal(guessPlaces(records, 'C타입 케이블').places[0].reason, '‘충전기’로 묶어 넣었어요');
  assert.equal(guessPlaces(records, '선크림').places[0].location, '화장대 › 2단');
});

test('learnIntoBundle: 묶음 기록에 찾은 물건 이름을 더해요 (중복 없이)', () => {
  const bundle = rec({ tags: ['수영용품', '튜브'] });
  assert.deepEqual(learnIntoBundle(bundle, ' 물안경 ', 7), { tags: ['수영용품', '튜브', '물안경'], confirmedAt: 7 });
  assert.deepEqual(learnIntoBundle(bundle, '튜브', 7).tags, ['수영용품', '튜브']);
});

test('수납 지식: 모든 종류의 수납장 모양 id가 실제 프리셋이고, 같이 두는 종류 id도 있어요', () => {
  const presets = new Set(FURNITURE.map((f) => f.id));
  const ids = new Set(CATEGORIES.map((c) => c.id));
  for (const c of CATEGORIES) {
    for (const p of c.presets ?? []) assert.ok(presets.has(p), `${c.id}: ${p}`);
    for (const w of c.with ?? []) assert.ok(ids.has(w), `${c.id} with ${w}`);
    for (const m of c.outMonths ?? []) assert.ok(m >= 1 && m <= 12);
  }
});

test('categoriesOf: 간절기 옷·소모품·귀중품', () => {
  assert.ok(categoriesOf('가디건').includes('between-season'));
  assert.ok(categoriesOf('털장갑').includes('winter-clothes'));
  assert.ok(categoriesOf('AA 건전지').includes('spares'));
  assert.ok(categoriesOf('인감도장').includes('valuables'));
});

test('eul: 받침에 맞춰 을/를을 붙여요', () => {
  assert.equal(eul('겨울옷'), '을');
  assert.equal(eul('침구'), '를');
  assert.equal(eul('서류'), '를');
  assert.equal(eul('전자기기·케이블'), '을');
});

test('guessPlaces: 같은 종류가 없으면 같이 두는 종류가 모인 자리를 알려줘요', () => {
  const records = [rec({ tags: ['리모컨'], location: '거실 › TV장 › 서랍' })];
  const g = guessPlaces(records, '퓨즈');
  assert.equal(g.places[0].kind, 'related');
  assert.equal(g.places[0].reason, '리모컨 · 같이 두는 경우가 많아요');
});

test('guessPlaces: 기록이 없어도 보통 그 종류를 두는 우리 집 수납장을 알려줘요', () => {
  const home = [
    { id: 's1', name: '침대 밑 서랍', roomName: '안방', furniture: 'underbed' },
    { id: 's2', name: '벙커', roomName: '아이방', furniture: null },
    { id: 's3', name: '신발장', roomName: '현관', furniture: 'shoe' },
  ];
  const g = guessPlaces([], '털장갑', [], home);
  assert.deepEqual(
    g.places.map((p) => p.location),
    ['안방 › 침대 밑 서랍', '아이방 › 벙커'],
  );
  assert.equal(g.places[0].kind, 'typical');
  assert.equal(g.places[0].reason, '보통 겨울옷을 두는 곳이에요');
  assert.equal(g.places[0].spotId, 's1');
});

test('guessPlaces: 기록으로 찾은 곳이 먼저고, 이미 나온 수납장은 보통 두는 곳에 다시 안 나와요', () => {
  const home = [
    { id: 's1', name: '침대 밑 서랍', roomName: '안방', furniture: 'underbed' },
    { id: 's2', name: '벙커', roomName: '아이방', furniture: null },
  ];
  const records = [rec({ tags: ['목도리'], location: '아이방 › 벙커 › 2번 가방', spotId: 's2', cellId: null })];
  const g = guessPlaces(records, '털장갑', [], home);
  assert.deepEqual(g.places.map((p) => p.kind), ['same', 'typical']);
  assert.equal(g.places[0].spotId, 's2');
  assert.equal(g.places[1].spotId, 's1');
});

test('guessPlaces: 정리 팁과 보통 두는 곳 이름을 같이 줘요', () => {
  const g = guessPlaces([], '롱패딩');
  assert.match(g.tip ?? '', /압축팩/);
  assert.deepEqual(g.usualPlaces, ['침대 밑', '벙커', '붙박이장']);
});
