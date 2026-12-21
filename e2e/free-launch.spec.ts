import { expect, type Page, test } from '@playwright/test';

import { finishOnboarding, SEARCH } from './helpers';

/** 온보딩을 끝내고 홈이 뜰 때까지 기다려요. 바로 주소를 바꾸면 홈으로 가던 이동과 부딪혀요 */
async function startAtHome(page: Page) {
  await finishOnboarding(page);
  await expect(page.getByPlaceholder(SEARCH).first()).toBeVisible();
}

// 무료 출시 모드 (#110): EXPO_PUBLIC_MONETIZATION 없이 만든 빌드는 광고·결제·플러스 안내가 없어요
test.skip(process.env.EXPO_PUBLIC_MONETIZATION === 'on', '수익화를 켠 빌드에선 확인하지 않아요');

test('방을 4개 넘게 만들어도 막히지 않아요', async ({ page }) => {
  await startAtHome(page);
  for (const name of ['안방', '거실', '창고', '작은방']) {
    await page.goto('/places/new');
    await page.getByPlaceholder('예: 안방').fill(name);
    await page.getByText('그림으로만').click();
    await page.getByRole('button', { name: '저장하고 수납장 고르기' }).click();
    await expect(page).toHaveURL(/\/places\/[^/]+$/);
  }
  await expect(page.getByText(/방은 \d+개까지 무료예요/)).toHaveCount(0);
});

test('설정에 요금제·플러스·구매 복원이 없어요', async ({ page }) => {
  await startAtHome(page);
  await page.goto('/settings');
  await expect(page.getByText('AI 메모', { exact: true })).toBeVisible();
  await expect(page.getByText('지금 쓰는 요금제')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '플러스 알아보기' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '구매 복원' })).toHaveCount(0);
});

test('페이월 주소로 들어오면 홈으로 돌아가요', async ({ page }) => {
  await startAtHome(page);
  await page.goto('/plus');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('광고 없이 쓰고 싶으세요?')).toHaveCount(0);
});
