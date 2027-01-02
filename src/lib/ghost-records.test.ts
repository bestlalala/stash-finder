import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isGhostRecord } from './ghost-records.ts';
import type { StashRecord } from './types.ts';

const empty: StashRecord = {
  id: 'a',
  itemPhotoUri: null,
  locationPhotoUri: null,
  tags: [],
  memo: '',
  location: '',
  status: 'pending_location',
  createdAt: 1,
  confirmedAt: null,
};

test('a pending record with nothing in it is a ghost', () => {
  assert.equal(isGhostRecord(empty), true);
  assert.equal(isGhostRecord({ ...empty, memo: '  ' }), true);
});

test('anything the user left behind keeps the record', () => {
  const kept: Partial<StashRecord>[] = [
    { itemPhotoUri: 'x.jpg' },
    { locationPhotoUri: 'x.jpg' },
    { tags: ['선풍기'] },
    { memo: '파란 상자' },
    { location: '안방 › 서랍장' },
    { spotId: 's1' },
    { status: 'complete' },
  ];
  for (const patch of kept) assert.equal(isGhostRecord({ ...empty, ...patch }), false, JSON.stringify(patch));
});
