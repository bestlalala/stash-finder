import { expect, test } from '@playwright/test';

import { finishOnboarding, recordFirstItem, search } from './helpers';

test('물건을 기록하면 검색에서 위치가 나오고, 새로고침해도 남아 있어요', async ({ page }) => {
  await finishOnboarding(page, '첫 물건 찍기');
  await expect(page).toHaveURL(/\/record\/item/);
  await recordFirstItem(page, '겨울 이불');

  await page.getByRole('button', { name: '완료' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('button', { name: /겨울 이불 안방 › 서랍장 3단 › 2단/ })).toBeVisible();

  await search(page, '이불');
  await expect(page.getByText('여기 있어요')).toBeVisible();
  await expect(page.getByText('안방 › 서랍장 3단', { exact: true })).toBeVisible();
  await expect(page.getByText('겨울 이불', { exact: true }).filter({ visible: true }).first()).toBeVisible();

  // 기기 안 저장(웹은 localStorage)이 새로고침 뒤에도 남는지
  await page.reload();
  await expect(page.getByText('여기 있어요')).toBeVisible();
});

test('기록이 없으면 못 찾았다고 알려 주고 찾으면 알려주세요를 남길 수 있어요', async ({ page }) => {
  await finishOnboarding(page);
  await search(page, '선풍기');
  await expect(page.getByText('‘선풍기’ 기록이 아직 없어요')).toBeVisible();
  await page.getByRole('button', { name: '찾으면 알려주세요' }).click();
  await expect(page.getByText('홈에 ‘선풍기 찾으셨어요?’ 카드를 남겨뒀어요')).toBeVisible();

  // 홈에 '찾으셨어요?' 카드로 남아요
  await page.goto('/');
  await expect(page.getByText(/선풍기/).filter({ visible: true }).first()).toBeVisible();
});
