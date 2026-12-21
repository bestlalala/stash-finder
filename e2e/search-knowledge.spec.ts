import { expect, test } from '@playwright/test';

import { search, seed } from './helpers';

// 기록은 없어도 우리 집 수납장 중 보통 그 종류를 두는 곳을 알려줘요 (#123)
test.beforeEach(async ({ page }) => {
  const now = Date.now();
  await seed(page, [{ id: 'a', tags: ['리모컨'], location: '거실 › TV장' }], {
    rooms: [
      { id: 'r1', name: '안방', mode: 'drawing', photoUri: null, createdAt: now },
      { id: 'r2', name: '현관', mode: 'drawing', photoUri: null, createdAt: now },
    ],
    spots: [
      { id: 's1', roomId: 'r1', name: '침대 밑 서랍', x: null, y: null, furniture: 'underbed' },
      { id: 's2', roomId: 'r2', name: '신발장', x: null, y: null, furniture: 'shoe' },
    ],
  });
});

test('기록이 없어도 보통 그 종류를 두는 우리 집 수납장과 정리 팁을 알려줘요', async ({ page }) => {
  await page.goto('/');
  await search(page, '털장갑');
  await expect(page.getByText('여기 있지 않을까요?')).toBeVisible();
  await expect(page.getByText('보통 겨울옷을 두는 곳이에요')).toBeVisible();
  await expect(page.getByText('침대 밑 서랍', { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText('신발장', { exact: true }).filter({ visible: true })).toHaveCount(0);
  await expect(page.getByText('정리 팁')).toBeVisible();

  await page.getByRole('button', { name: '여기 있었어요' }).click();
  await expect(page.getByText(/다음부터 .털장갑.으로 바로 찾아요/)).toBeVisible();
});

test('같은 종류가 없으면 같이 두는 물건이 있는 곳을 알려줘요', async ({ page }) => {
  await page.goto('/');
  await search(page, '퓨즈');
  await expect(page.getByText('리모컨 · 같이 두는 경우가 많아요')).toBeVisible();
});
