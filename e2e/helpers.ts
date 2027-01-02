import { expect, type Page } from '@playwright/test';

export const SEARCH = '뭘 찾으세요?';

/** 첫 실행 온보딩을 끝까지 넘기고 AI 없이 쓰기를 골라 홈으로 가요 */
export async function finishOnboarding(page: Page, next: '둘러보기' | '첫 물건 찍기' = '둘러보기') {
  await page.goto('/');
  await expect(page).toHaveURL(/\/onboarding/);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: '다음' }).click();
  await page.getByText('AI 없이 쓰기').click();
  await page.getByRole('button', { name: next }).click();
}

/** 홈 검색칸에서 찾기 */
export async function search(page: Page, query: string) {
  const box = page.getByPlaceholder(SEARCH).first();
  await box.fill(query);
  await box.press('Enter');
  await expect(page).toHaveURL(/\/search\?q=/);
}

/** 카메라 화면에서 셔터 누르기 (크롬 가짜 카메라) */
export async function shoot(page: Page) {
  const shutter = page.getByRole('button', { name: '찍기', exact: true });
  await expect(shutter).toBeEnabled();
  await shutter.click();
}

/**
 * 물건을 찍고 이름을 적은 뒤 그림 방 › 수납장 › 칸을 골라 저장까지 해요.
 * 처음 쓰는 상태(방 없음)에서 시작한다고 봐요.
 */
export async function recordFirstItem(page: Page, name: string) {
  await shoot(page);
  await expect(page).toHaveURL(/\/record\/waiting/);
  const nameBox = page.getByPlaceholder('물건 이름 적기 (예: 선풍기)');
  await nameBox.click();
  await page.keyboard.type(name);
  await nameBox.press('Enter');
  await expect(page.getByRole('button', { name: new RegExp(`^${name}`) })).toBeVisible();
  await page.getByRole('button', { name: '넣었어요 · 위치 찍기' }).click();

  await expect(page).toHaveURL(/\/record\/location/);
  await page.getByRole('button', { name: /고르기/ }).click();
  await expect(page).toHaveURL(/\/places\/pick/);
  await page.getByRole('button', { name: '방 추가하기' }).click();

  await expect(page).toHaveURL(/\/places\/new/);
  await page.getByRole('button', { name: '안방', exact: true }).click();
  await page.getByText('그림으로만').click();
  await page.getByRole('button', { name: '저장하고 수납장 고르기' }).click();

  await expect(page).toHaveURL(/\/places\/pick/);
  await page.getByRole('button', { name: '+ 수납장 추가' }).click();
  await page.getByRole('button', { name: '서랍장 3단', exact: true }).click();
  await page.getByRole('button', { name: '여기에 넣었어요' }).click();
  await expect(page.getByText('어느 칸인가요?')).toBeVisible();
  await page.getByRole('button', { name: '2단', exact: true }).click();

  await expect(page).toHaveURL(/\/record\/location/);
  await expect(page.getByText('안방 › 서랍장 3단 › 2단')).toBeVisible();
  await shoot(page);
  await expect(page).toHaveURL(/\/record\/saved/);
  await expect(page.getByText('저장했어요')).toBeVisible();
}

type SeedRecord = { id: string; tags: string[]; location: string; memo?: string; takenOutAt?: number | null; spotId?: string; cellId?: string };

/** 온보딩을 본 상태로, 기록을 미리 넣고 시작해요 (웹은 AsyncStorage가 localStorage예요) */
export async function seed(page: Page, records: SeedRecord[], places: { rooms: object[]; spots: object[] } | null = null) {
  const now = Date.now();
  const full = records.map((r) => ({
    itemPhotoUri: null,
    locationPhotoUri: null,
    memo: '',
    status: 'complete',
    createdAt: now,
    confirmedAt: null,
    ...r,
  }));
  await page.addInitScript((data) => {
    // 새로고침 때마다 다시 넣지 않게 처음 한 번만
    if (localStorage.getItem('stash/onboarded/v1')) return;
    localStorage.setItem('stash/onboarded/v1', '1');
    localStorage.setItem('stash/records/v1', JSON.stringify(data.records));
    if (data.places) localStorage.setItem('stash/places/v1', JSON.stringify(data.places));
  }, { records: full, places });
}
