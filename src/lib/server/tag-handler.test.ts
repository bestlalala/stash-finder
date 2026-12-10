import assert from 'node:assert/strict';
import { test } from 'node:test';

import { daySeoul, handleTag, monthKeySeoul, type ModelOutcome, type QuotaDeps, type TagDeps } from './tag-handler.ts';

const RESULT = {
  kind: 'items' as const,
  tags: ['전기장판'],
  aliases: ['온수매트'],
  labelText: '',
  guesses: [],
  memoPrompt: '',
};

type Calls = string[];

/** 호출 기록을 남기는 가짜 deps. 월 사용량은 맵으로 흉내 내요 */
function setup(over: Partial<TagDeps> = {}, quotaOver: Partial<QuotaDeps> = {}) {
  const calls: Calls = [];
  const monthly = new Map<string, number>();
  let daily = 0;
  const quota: QuotaDeps = {
    getUserId: async (token) => (token === 'good' ? 'user-1' : null),
    isPlus: async () => false,
    consumeUser: async (user, month, limit) => {
      calls.push(`consumeUser:${month}`);
      const key = `${user}|${month}`;
      const n = monthly.get(key) ?? 0;
      if (limit !== null && n >= limit) return null;
      monthly.set(key, n + 1);
      return n + 1;
    },
    refundUser: async (user, month) => {
      calls.push('refundUser');
      const key = `${user}|${month}`;
      monthly.set(key, Math.max((monthly.get(key) ?? 0) - 1, 0));
    },
    consumeDaily: async (_day, cap) => {
      calls.push('consumeDaily');
      if (daily >= cap) return null;
      daily += 1;
      return daily;
    },
    refundDaily: async () => {
      calls.push('refundDaily');
      daily = Math.max(daily - 1, 0);
    },
    ...quotaOver,
  };
  const deps: TagDeps = {
    now: () => new Date('2026-12-09T03:00:00Z'),
    quota,
    localRateLimited: () => false,
    callModel: async (): Promise<ModelOutcome> => {
      calls.push('callModel');
      return { ok: true, result: RESULT };
    },
    limits: { freeMonthly: 30, dailyCap: 2000, maxImageChars: 1000 },
    ...over,
  };
  return { deps, calls, monthly };
}

function req(body: unknown, token: string | null = 'good') {
  return new Request('http://localhost/api/tag', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

const OK_BODY = { image: 'aGVsbG8=', installId: 'install-12345678' };

test('returns the model result with usage', async () => {
  const { deps } = setup();
  const res = await handleTag(req(OK_BODY), deps);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.tags, ['전기장판']);
  assert.deepEqual(body.aliases, ['온수매트']);
  assert.deepEqual(body.usage, { used: 1, limit: 30 });
});

test('plus users get limit null', async () => {
  const { deps } = setup({}, { isPlus: async () => true });
  const body = await (await handleTag(req(OK_BODY), deps)).json();
  assert.deepEqual(body.usage, { used: 1, limit: null });
});

test('returns 429 quota_exceeded with usage when the monthly limit is hit, without calling the model', async () => {
  const { deps, calls } = setup({ limits: { freeMonthly: 1, dailyCap: 2000, maxImageChars: 1000 } });
  await handleTag(req(OK_BODY), deps);
  calls.length = 0;
  const res = await handleTag(req(OK_BODY), deps);
  assert.equal(res.status, 429);
  const body = await res.json();
  assert.equal(body.error, 'quota_exceeded');
  assert.deepEqual(body.usage, { used: 1, limit: 1 });
  assert.ok(!calls.includes('callModel'));
});

test('returns 503 service_busy and refunds the user when the daily cap is hit', async () => {
  const { deps, calls, monthly } = setup({ limits: { freeMonthly: 30, dailyCap: 0, maxImageChars: 1000 } });
  const res = await handleTag(req(OK_BODY), deps);
  assert.equal(res.status, 503);
  assert.equal((await res.json()).error, 'service_busy');
  assert.ok(calls.includes('refundUser'));
  assert.equal(monthly.get('user-1|2026-12'), 0);
});

test('refunds both reservations when the model fails', async () => {
  const { deps, calls } = setup({
    callModel: async () => ({ ok: false, code: 'ai_error', status: 502 }),
  });
  const res = await handleTag(req(OK_BODY), deps);
  assert.equal(res.status, 502);
  assert.ok(calls.includes('refundUser') && calls.includes('refundDaily'));
});

test('refunds both reservations when the model throws', async () => {
  const { deps, calls } = setup({
    callModel: async () => {
      throw new Error('boom');
    },
  });
  const res = await handleTag(req(OK_BODY), deps);
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error, 'ai_error');
  assert.ok(calls.includes('refundUser') && calls.includes('refundDaily'));
});

test('returns 503 and keeps nothing reserved when the quota store fails', async () => {
  const { deps, calls } = setup({}, {
    consumeUser: async () => {
      throw new Error('db down');
    },
  });
  const res = await handleTag(req(OK_BODY), deps);
  assert.equal(res.status, 503);
  assert.ok(!calls.includes('callModel'));
});

test('returns 401 without a valid token', async () => {
  const { deps } = setup();
  assert.equal((await handleTag(req(OK_BODY, null), deps)).status, 401);
  assert.equal((await handleTag(req(OK_BODY, 'bad'), deps)).status, 401);
});

test('returns 400 for bad bodies and oversized images', async () => {
  const { deps } = setup();
  assert.equal((await handleTag(req('not json'), deps)).status, 400);
  assert.equal((await handleTag(req({ ...OK_BODY, image: '' }), deps)).status, 400);
  assert.equal((await handleTag(req({ ...OK_BODY, installId: 'x' }), deps)).status, 400);
  assert.equal((await handleTag(req({ ...OK_BODY, image: 'a'.repeat(1001) }), deps)).status, 400);
});

test('without quota deps it falls back to the local rate limit and returns no usage', async () => {
  const { deps } = setup({ quota: null });
  const body = await (await handleTag(req(OK_BODY, null), deps)).json();
  assert.equal(body.usage, undefined);
  const limited = setup({ quota: null, localRateLimited: () => true });
  assert.equal((await handleTag(req(OK_BODY, null), limited.deps)).status, 429);
});

test('counts the month in Seoul time', async () => {
  const { deps, calls } = setup({ now: () => new Date('2026-12-31T16:00:00Z') });
  await handleTag(req(OK_BODY), deps);
  assert.ok(calls.includes('consumeUser:2027-01'));
  assert.equal(monthKeySeoul(new Date('2026-12-31T14:59:00Z')), '2026-12');
  assert.equal(daySeoul(new Date('2026-12-31T16:00:00Z')), '2027-01-01');
});

test('passes the requested language to the model, ignoring non-strings', async () => {
  const seen: (string | undefined)[] = [];
  const { deps } = setup({
    callModel: async (_image, language) => {
      seen.push(language);
      return { ok: true, result: RESULT };
    },
  });
  await handleTag(req({ ...OK_BODY, language: 'en' }), deps);
  await handleTag(req({ ...OK_BODY, language: 42 }), deps);
  await handleTag(req(OK_BODY), deps);
  assert.deepEqual(seen, ['en', undefined, undefined]);
});
