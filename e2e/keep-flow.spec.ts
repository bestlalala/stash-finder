import { expect, test, type Page } from '@playwright/test';

import { search, seed } from './helpers';

// 하던 일이 끊기거나 적은 것이 사라지지 않아요 (#143)
test.beforeEach(async ({ page }) => {
  await seed(
    page,
    [
      { id: 'a', tags: ['선풍기'], location: '안방 › 서랍장 › 2단', spotId: 's1', cellId: 'd2' },
      { id: 'b', tags: ['담요'], location: '안방 › 서랍장', spotId: 's1' },
    ],
    {
      rooms: [{ id: 'r1', name: '안방', mode: 'drawing', photoUri: null, createdAt: Date.now() }],
      spots: [{ id: 's1', roomId: 'r1', name: '서랍장', x: null, y: null, furniture: 'drawers-3' }],
    },
  );
  await page.goto('/');
  await expect(page.getByText('우리집 한눈에')).toBeVisible();
});

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).filter({ visible: true });
const stored = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('stash/records/v1') ?? '[]') as { id: string; location: string; spotId: string | null }[]);
const startWithoutItem = async (page: Page) => {
  await button(page, '넣어둘 물건 찍기').click();
  await button(page, '건너뛰기').click();
  await expect(page).toHaveURL(/\/record\/location/);
};

test('기록하다 방을 고치고 완료를 누르면 위치 고르기로 돌아가요', async ({ page }) => {
  await startWithoutItem(page);
  await button(page, '위치 고르기').click();
  await button(page, /안방 수정/).click();
  await expect(page).toHaveURL(/\/places\/r1/);
  await button(page, '완료').click();
  await expect(page).toHaveURL(/\/places\/pick/);
});

test('물건 사진을 건너뛰고 뒤로 가면 빈 기록이 남지 않아요', async ({ page }) => {
  await startWithoutItem(page);
  expect(await stored(page)).toHaveLength(2);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  expect(await stored(page)).toHaveLength(2);

  // 위치까지 고르고 나가도 같아요
  await startWithoutItem(page);
  await button(page, /여기로 정하기/).click();
  await expect.poll(async () => (await stored(page)).length).toBe(3);
  await page.goBack();
  await expect.poll(async () => (await stored(page)).length).toBe(2);
});

test('옮기기에서 그대로 두면 위치가 남고, 비우기는 메뉴에서 물어보고 해요', async ({ page }) => {
  await page.goto('/record/saved?id=a');
  await button(page, '다른 곳으로 옮기기').click();
  await expect(button(page, '위치 미정으로 두기')).toHaveCount(0);
  await button(page, '그대로 두기').click();
  await expect(page.getByText('안방 › 서랍장 › 2단').filter({ visible: true })).toBeVisible();

  await button(page, '기록 메뉴').click();
  await page.getByRole('menuitem', { name: '위치 비우기' }).click();
  await button(page, '취소').click();
  expect((await stored(page)).find((r) => r.id === 'a')?.location).toBe('안방 › 서랍장 › 2단');

  await button(page, '기록 메뉴').click();
  await page.getByRole('menuitem', { name: '위치 비우기' }).click();
  await button(page, '위치 비우기').click();
  await expect(page.getByText('위치 미정').filter({ visible: true })).toBeVisible();
  expect((await stored(page)).find((r) => r.id === 'a')?.spotId).toBeNull();
});

test('기록 수정에서 뒤로 가면 기록 보기로 돌아가요', async ({ page }) => {
  await search(page, '선풍기');
  await page.goto('/record/saved?id=a');
  for (const back of [() => page.goBack(), () => button(page, '뒤로').click(), () => button(page, '수정 끝').click()]) {
    await button(page, '수정').click();
    await expect(page.getByText('기록 수정').filter({ visible: true })).toBeVisible();
    await back();
    await expect(page.getByText('어디에 있나요?').filter({ visible: true })).toBeVisible();
  }
});

test('수납장 이름을 바꾸다 뒤로 가도 저장되고, 모양을 구경해도 칸 기록은 남아요', async ({ page }) => {
  await page.goto('/spot/s1');
  await button(page, /고치기/).click();
  await button(page, '이름 바꾸기').click();
  await page.getByLabel('수납장 이름').fill('엄마 서랍장');
  // 다른 모양을 눌러 보면 잃는 칸을 알려 주고, 원래 모양으로 되돌리면 그대로예요
  await button(page, '옷장').first().click();
  await expect(page.getByText(/물건 1개는 칸 이름이 지워져요/)).toBeVisible();
  await button(page, '서랍장 3단').first().click();
  await expect(page.getByText(/칸 이름이 지워져요/)).toHaveCount(0);
  await button(page, '뒤로').click();
  await expect.poll(async () => (await stored(page)).find((r) => r.id === 'a')?.location).toBe('안방 › 엄마 서랍장 › 2단');
});

test('검색에서 연 기록을 지우면 검색 결과로 돌아가요', async ({ page }) => {
  await search(page, '서랍장');
  await button(page, /담요|선풍기/).last().click();
  await expect(page).toHaveURL(/\/record\/saved/);
  // 수정 화면에서 지워도 지워진 기록의 보기 화면에 멈추지 않아요
  await button(page, '수정').click();
  await expect(page.getByText('기록 수정').filter({ visible: true })).toBeVisible();
  await button(page, '기록 메뉴').click();
  await page.getByRole('menuitem', { name: '이 기록 삭제' }).click();
  await button(page, '삭제').click();
  await expect(page).toHaveURL(/\/search/);
  expect(await stored(page)).toHaveLength(1);
});
