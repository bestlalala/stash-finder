import { expect, test } from '@playwright/test';

import { finishOnboarding } from './helpers';

test('설정 → 오픈소스 라이선스에서 주요 패키지 원문을 펼쳐 볼 수 있어요', async ({ page }) => {
  await finishOnboarding(page);
  await page.getByRole('button', { name: '설정', exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.getByRole('button', { name: '오픈소스 라이선스' }).click();
  await expect(page).toHaveURL(/\/licenses$/);

  for (const name of ['expo', 'react-native', 'react']) {
    await expect(page.getByRole('button', { name: new RegExp(`^${name} \\d`) })).toBeVisible();
  }

  const react = page.getByRole('button', { name: /^react \d/ });
  await react.click();
  await expect(react).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText(/Copyright \(c\) Meta Platforms/).first()).toBeVisible();

  await react.click();
  await expect(react).toHaveAttribute('aria-expanded', 'false');
});
