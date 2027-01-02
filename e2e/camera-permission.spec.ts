import { expect, test } from '@playwright/test';

import { finishOnboarding } from './helpers';

const HINT = '넣을 물건을 펼쳐 놓고 한 번에 찍어 주세요';
const ASK = '사진을 찍으려면 카메라 권한이 필요해요.';

test('카메라 권한이 있으면 찍는 방법을 알려 줘요', async ({ page }) => {
  await finishOnboarding(page, '첫 물건 찍기');
  await expect(page.getByText(HINT)).toBeVisible();
  await expect(page.getByText(ASK)).toHaveCount(0);
});

test.describe('카메라 권한이 없을 때', () => {
  test.use({ permissions: [] });

  // 큰 글자에서 두 안내가 겹쳐 둘 다 읽기 어려웠어요 (#138)
  test('권한 안내만 보이고 찍는 방법 안내는 숨겨요', async ({ page }) => {
    await finishOnboarding(page, '첫 물건 찍기');
    await expect(page.getByText(ASK)).toBeVisible();
    await expect(page.getByRole('button', { name: '카메라 허용하기' })).toBeVisible();
    await expect(page.getByText(HINT)).toHaveCount(0);
  });
});
