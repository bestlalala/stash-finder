import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { before, test } from 'node:test';

import { PGlite } from '@electric-sql/pglite';

const USER = '00000000-0000-0000-0000-000000000001';
const OTHER = '00000000-0000-0000-0000-000000000002';

let db: PGlite;

async function num(sql: string, params: unknown[]): Promise<number | null> {
  const res = await db.query<{ n: number | null }>(`select ${sql} as n`, params);
  return res.rows[0].n;
}

before(async () => {
  db = new PGlite();
  // Supabase가 미리 만들어 두는 롤. 로컬 Postgres엔 없어서 흉내만 내요
  await db.exec('create role anon; create role authenticated; create role service_role;');
  const dir = new URL('./migrations/', import.meta.url);
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(new URL(file, dir), 'utf8'));
  }
});

test('consume_ai_tag counts up to the limit, then returns null', async () => {
  for (let i = 1; i <= 3; i++) assert.equal(await num('consume_ai_tag($1, $2, $3)', [USER, '2026-12', 3]), i);
  assert.equal(await num('consume_ai_tag($1, $2, $3)', [USER, '2026-12', 3]), null);
});

test('refund_ai_tag gives one use back', async () => {
  await db.query('select refund_ai_tag($1, $2)', [USER, '2026-12']);
  assert.equal(await num('consume_ai_tag($1, $2, $3)', [USER, '2026-12', 3]), 3);
});

test('refund_ai_tag never goes below zero', async () => {
  for (let i = 0; i < 5; i++) await db.query('select refund_ai_tag($1, $2)', [OTHER, '2026-12']);
  assert.equal(await num('consume_ai_tag($1, $2, $3)', [OTHER, '2026-12', 30]), 1);
});

test('months are counted separately', async () => {
  assert.equal(await num('consume_ai_tag($1, $2, $3)', [USER, '2027-01', 3]), 1);
});

test('a null limit never blocks (plus users)', async () => {
  const user = '00000000-0000-0000-0000-000000000003';
  for (let i = 1; i <= 40; i++) assert.equal(await num('consume_ai_tag($1, $2, $3)', [user, '2026-12', null]), i);
});

test('concurrent calls never exceed the limit', async () => {
  const user = '00000000-0000-0000-0000-000000000004';
  const results = await Promise.all(
    Array.from({ length: 40 }, () => num('consume_ai_tag($1, $2, $3)', [user, '2026-12', 30])),
  );
  assert.equal(results.filter((n) => n !== null).length, 30);
});

test('consume_ai_daily stops at the cap and refund gives it back', async () => {
  assert.equal(await num('consume_ai_daily($1::date, $2)', ['2026-12-09', 2]), 1);
  assert.equal(await num('consume_ai_daily($1::date, $2)', ['2026-12-09', 2]), 2);
  assert.equal(await num('consume_ai_daily($1::date, $2)', ['2026-12-09', 2]), null);
  await db.query('select refund_ai_daily($1::date)', ['2026-12-09']);
  assert.equal(await num('consume_ai_daily($1::date, $2)', ['2026-12-09', 2]), 2);
});

test('is_plus is false without a row or after plus_until, true before it', async () => {
  const user = '00000000-0000-0000-0000-000000000005';
  const flag = async () => (await db.query<{ p: boolean }>('select is_plus($1) as p', [user])).rows[0].p;
  assert.equal(await flag(), false);
  await db.query(`insert into entitlements(user_id, plus_until) values ($1, now() + interval '1 day')`, [user]);
  assert.equal(await flag(), true);
  await db.query(`update entitlements set plus_until = now() - interval '1 day' where user_id = $1`, [user]);
  assert.equal(await flag(), false);
});

test('anon and authenticated roles cannot call the quota functions', async () => {
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`set role ${role}`);
    await assert.rejects(db.query('select consume_ai_tag($1, $2, $3)', [USER, '2026-12', 30]), /permission denied/);
    await db.exec('reset role');
  }
});
