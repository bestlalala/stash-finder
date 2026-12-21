import { expect, test } from '@playwright/test';

// 스토어에 적는 약관·개인정보처리방침 주소가 실제로 열리는지
for (const path of ['/privacy', '/terms']) {
  test(`${path} 페이지가 온보딩 없이 열려요`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.locator('body')).not.toBeEmpty();
    await expect(page.getByRole('button', { name: '건너뛰기' })).toHaveCount(0);
  });
}
