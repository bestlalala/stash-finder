import { expect, test, type Page } from '@playwright/test';

import { search, seed } from './helpers';

const ROOM_PHOTO =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#d9cbb5"/><rect x="60" y="180" width="260" height="320" fill="#a58a68"/><rect x="480" y="260" width="260" height="240" fill="#8a6f50"/></svg>',
  );

// 검색 결과와 기록 보기의 방 사진 핀이 홈 "우리집 한눈에"와 똑같이 반응해요
test.beforeEach(async ({ page }) => {
  await seed(
    page,
    [
      { id: 'a', tags: ['선풍기'], location: '거실 › 붙박이장', spotId: 's1' },
      { id: 'b', tags: ['담요'], location: '거실 › 붙박이장', spotId: 's1' },
      { id: 'c', tags: ['공구함'], location: '거실 › TV장', spotId: 's2' },
    ],
    {
      rooms: [{ id: 'r1', name: '거실', mode: 'photo', photoUri: ROOM_PHOTO, createdAt: Date.now() }],
      spots: [
        // 사진에 자리가 없는 수납장은 번호를 차지하지 않아요
        { id: 's0', roomId: 'r1', name: '자리 없는 상자', x: null, y: null },
        { id: 's1', roomId: 'r1', name: '붙박이장', x: 0.25, y: 0.3 },
        { id: 's2', roomId: 'r1', name: 'TV장', x: 0.75, y: 0.2 },
      ],
    },
  );
  await page.goto('/');
});

/** 뒤에 깔린 홈에도 같은 이름의 핀이 있어서, 지금 보이는 화면 것만 골라요 */
const visibleButton = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).filter({ visible: true });

test('검색 결과에서 핀을 누르면 그 자리 물건 카드가 뜨고, 물건을 눌러 기록으로 가요', async ({ page }) => {
  await search(page, '선풍기');
  const here = visibleButton(page, '붙박이장, 여기 있어요, 물건 2개 보기');
  await expect(here).toBeVisible();
  await expect(here).toHaveText('1');

  await here.click();
  await expect(visibleButton(page, '담요, 붙박이장, 기록 보기')).toBeVisible();

  // 다른 핀을 누르면 카드가 바로 바뀌어요
  await visibleButton(page, 'TV장, 물건 1개 보기').click();
  await expect(visibleButton(page, '담요, 붙박이장, 기록 보기')).toHaveCount(0);
  await visibleButton(page, '공구함, TV장, 기록 보기').click();
  await expect(page).toHaveURL(/\/record\/saved\?id=c/);
});

test('검색 결과에서 사진 빈 곳을 누르면 카드가 먼저 닫히고, 한 번 더 누르면 방을 크게 봐요', async ({ page }) => {
  await search(page, '선풍기');
  await visibleButton(page, 'TV장, 물건 1개 보기').click();
  await visibleButton(page, '물건 카드 닫기').click({ position: { x: 20, y: 20 } });
  await expect(visibleButton(page, '공구함, TV장, 기록 보기')).toHaveCount(0);
  await expect(page).toHaveURL(/\/search/);

  await visibleButton(page, '거실 크게 보기').click({ position: { x: 20, y: 20 } });
  await expect(page).toHaveURL(/\/room\/r1/);
});

test('기록 보기에서도 카드가 뜨고, 지금 보는 물건은 다시 열리지 않아요', async ({ page }) => {
  await page.goto('/record/saved?id=a');
  await visibleButton(page, '붙박이장, 여기 있어요, 물건 2개 보기').click();
  await expect(page.getByText(/지금 보는 물건/).filter({ visible: true })).toBeVisible();
  await expect(visibleButton(page, '선풍기, 붙박이장, 지금 보는 물건')).toBeDisabled();

  await visibleButton(page, '담요, 붙박이장, 기록 보기').click();
  await expect(page).toHaveURL(/id=b/);
});
