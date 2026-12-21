import { expect, test } from '@playwright/test';

import { search, seed } from './helpers';

const DAY = 86_400_000;

test.beforeEach(async ({ page }) => {
  await seed(page, [
    { id: 'a', tags: ['래시가드'], location: '안방 › 서랍장 › 3단' },
    { id: 'b', tags: ['반바지'], location: '안방 › 서랍장 › 3단' },
    { id: 'c', tags: ['비치타월'], location: '베란다 › 선반' },
    { id: 'd', tags: ['샌들'], location: '현관 › 신발장', takenOutAt: Date.now() - 3 * DAY },
    { id: 'e', tags: ['겨울 이불'], location: '안방 › 붙박이장' },
  ]);
});

test('오타로 찾으면 맞는 이름을 제안하고, 누르면 바로 찾아요', async ({ page }) => {
  await page.goto('/');
  await search(page, '이볼');
  await expect(page.getByText('혹시 이 이름인가요?')).toBeVisible();
  await page.getByRole('button', { name: '겨울 이불' }).click();
  await expect(page.getByText('여기 있어요')).toBeVisible();
  await expect(page.getByText('붙박이장', { exact: true }).filter({ visible: true }).first()).toBeVisible();
});

test('기록이 없어도 같은 종류가 모인 곳과 꺼내 쓰는 중인 물건을 알려줘요', async ({ page }) => {
  await page.goto('/');
  await search(page, '수영복');
  await expect(page.getByText('‘수영복’ 기록이 아직 없어요')).toBeVisible();
  await expect(page.getByText('여기 있지 않을까요?')).toBeVisible();
  await expect(page.getByText('여름옷 2개 · 래시가드, 반바지')).toBeVisible();
  await expect(page.getByText('꺼내 쓰고 아직 안 넣었어요')).toBeVisible();
  await expect(page.getByText('샌들', { exact: true }).filter({ visible: true })).toBeVisible();
  // 찾으면 알려주세요는 그대로 남아요
  await expect(page.getByRole('button', { name: '찾으면 알려주세요' })).toBeVisible();
});

test('아니에요를 누르면 그 자리는 빠져요', async ({ page }) => {
  await page.goto('/');
  await search(page, '수영복');
  const first = page.getByText('여름옷 2개 · 래시가드, 반바지');
  await expect(first).toBeVisible();
  await page.getByRole('button', { name: '아니에요' }).first().click();
  await expect(first).toHaveCount(0);
  await expect(page.getByText('수영 용품 1개 · 비치타월')).toBeVisible();
});

test('여기 있었어요를 누르면 그 자리에 기록되고 다음엔 바로 찾아요', async ({ page }) => {
  await page.goto('/');
  await search(page, '수영복');
  await page.getByRole('button', { name: '여기 있었어요' }).first().click();
  await expect(page.getByText(/다음부터 .수영복.으로 바로 찾아요/)).toBeVisible();
  await expect(page.getByText('여기 있어요')).toBeVisible();

  await page.goto('/');
  await search(page, '수영복');
  await expect(page.getByText('여기 있어요')).toBeVisible();
  await expect(page.getByText('안방 › 서랍장', { exact: true }).filter({ visible: true }).first()).toBeVisible();
});

test.describe('묶어 넣은 기록', () => {
  test('수영용품으로 묶어 넣었으면 물안경을 찾을 때 그 묶음을 먼저 알려주고, 맞으면 묶음에 이름을 더해요', async ({ browser }) => {
    // 위 beforeEach와 다른 기록으로 시작하려고 새 페이지를 열어요
    const page = await browser.newPage();
    await seed(page, [
      { id: 'w1', tags: ['래시가드'], location: '안방 › 서랍장 › 3단' },
      { id: 'w2', tags: ['수영용품'], location: '베란다 › 선반 › 2칸' },
      { id: 'w3', tags: ['충전기'], location: '거실 › TV장' },
    ]);
    await page.goto('/');
    await search(page, '물안경');
    await expect(page.getByText('‘수영용품’으로 묶어 넣었어요')).toBeVisible();
    await page.getByRole('button', { name: '여기 있었어요' }).first().click();
    await expect(page.getByText(/‘수영용품’에 ‘물안경’도 적어 뒀어요/)).toBeVisible();

    await page.goto('/');
    await search(page, '물안경');
    await expect(page.getByText('여기 있어요')).toBeVisible();
    await expect(page.getByText('2칸', { exact: true }).filter({ visible: true }).first()).toBeVisible();
    await page.close();
  });
});
