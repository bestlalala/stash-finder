import { expect, test } from '@playwright/test';

import { finishOnboarding } from './helpers';

test('처음 열면 온보딩이 나오고, 둘러보기 뒤에는 다시 안 나와요', async ({ page }) => {
  await finishOnboarding(page);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByLabel('넣어둘 물건 찍기')).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('넣어둘 물건 찍기')).toBeVisible();
  await expect(page).not.toHaveURL(/\/onboarding/);
});

test('건너뛰기로 바로 홈에 갈 수 있어요', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '건너뛰기' }).click();
  await expect(page.getByLabel('넣어둘 물건 찍기')).toBeVisible();
});
