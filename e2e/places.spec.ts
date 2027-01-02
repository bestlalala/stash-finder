import { expect, test } from '@playwright/test';

import { finishOnboarding } from './helpers';

test('그림 방을 만들고 수납장을 놓으면 우리집 공간에 남아요', async ({ page }) => {
  await finishOnboarding(page);
  await page.getByRole('button', { name: '우리집 공간' }).click();
  await expect(page.getByText('아직 등록한 방이 없어요')).toBeVisible();

  await page.getByRole('button', { name: '+ 방 추가' }).click();
  await page.getByPlaceholder('예: 안방').fill('창고');
  await page.getByText('그림으로만').click();
  await page.getByRole('button', { name: '저장하고 수납장 고르기' }).click();

  await expect(page).toHaveURL(/\/places\/[^/]+$/);
  await page.getByRole('button', { name: '수납장 추가', exact: true }).click();
  await page.getByRole('button', { name: '선반 3칸', exact: true }).click();
  await page.getByRole('button', { name: '추가', exact: true }).click();
  await expect(page.getByText('+ 수납장으로 집에 있는')).toHaveCount(0);
  await page.getByRole('button', { name: '완료' }).click();
  // 들어왔던 우리집 공간으로 돌아가요
  await expect(page).toHaveURL(/\/places$/);
  await page.getByRole('button', { name: '뒤로' }).filter({ visible: true }).click();

  // 홈 '우리집 한눈에'에 방과 수납장이 보이고, 새로고침해도 남아요
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('우리집 한눈에')).toBeVisible();
  await expect(page.getByText('창고 고치기 ›')).toBeVisible();
  await expect(page.getByText('선반 3칸').filter({ visible: true }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('창고 고치기 ›')).toBeVisible();
});
