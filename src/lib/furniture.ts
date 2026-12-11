/**
 * 미리 그려둔 수납장 모양들. 사용자는 집에 있는 것과 비슷한 걸 골라요.
 * 칸(cell)마다 id가 있어서 기록이 "서랍장 › 2단"처럼 칸까지 가리킬 수 있어요.
 * 한 번 내보낸 프리셋의 id와 칸 id는 바꾸지 마세요 (저장된 기록이 그 id를 써요).
 */

import type { Language } from '@/i18n/languages';

export type CellKind = 'shelf' | 'drawer' | 'door';

/** label은 한국어, labelEn은 영어예요. 언어가 셋 이상이 되면 언어별 맵으로 바꿔요 */
export type FurnitureCell = { id: string; label: string; labelEn: string; kind: CellKind; flex?: number };

export type FurnitureRow = { flex: number; cells: FurnitureCell[] };

export type FurniturePreset = {
  id: string;
  name: string;
  nameEn: string;
  /** 가로 ÷ 세로 */
  aspect: number;
  rows: FurnitureRow[];
  /** 고르는 목록에서는 숨기지만, 이미 이걸 쓰는 수납장은 그대로 그려요 (저장된 id를 안 바꾸려고) */
  legacy?: boolean;
};

const drawers = (n: number): FurnitureRow[] =>
  Array.from({ length: n }, (_, i) => ({
    flex: 1,
    cells: [{ id: `d${i + 1}`, label: `${i + 1}단`, labelEn: `Drawer ${i + 1}`, kind: 'drawer' as const }],
  }));

const shelves = (n: number): FurnitureRow[] =>
  Array.from({ length: n }, (_, i) => ({
    flex: 1,
    cells: [{ id: `s${i + 1}`, label: `${i + 1}칸`, labelEn: `Shelf ${i + 1}`, kind: 'shelf' as const }],
  }));

export const FURNITURE: FurniturePreset[] = [
  // 붙박이장·옷장은 문마다 칸이 나뉜 게 아니라, 문을 열면 안쪽에 선반·옷 거는 칸·서랍이 있어요.
  // 그래서 "문"이 아니라 안쪽 칸으로 나눈 모양을 새로 만들고, 예전 문 기준 모양은 목록에서 숨겨요.
  {
    id: 'closet-inner',
    name: '붙박이장',
    nameEn: 'Built-in closet',
    aspect: 0.8,
    rows: [
      {
        flex: 1,
        cells: [
          { id: 'shelf-l', label: '왼쪽 위 선반', labelEn: 'Top shelf, left', kind: 'shelf' },
          { id: 'shelf-r', label: '오른쪽 위 선반', labelEn: 'Top shelf, right', kind: 'shelf' },
        ],
      },
      {
        flex: 3,
        cells: [
          { id: 'hang-l', label: '왼쪽 옷 거는 칸', labelEn: 'Hanging area, left', kind: 'shelf' },
          { id: 'hang-r', label: '오른쪽 옷 거는 칸', labelEn: 'Hanging area, right', kind: 'shelf' },
        ],
      },
      {
        flex: 1,
        cells: [
          { id: 'low-l', label: '왼쪽 아래 서랍', labelEn: 'Bottom drawer, left', kind: 'drawer' },
          { id: 'low-r', label: '오른쪽 아래 서랍', labelEn: 'Bottom drawer, right', kind: 'drawer' },
        ],
      },
    ],
  },
  {
    id: 'wardrobe-inner',
    name: '옷장',
    nameEn: 'Wardrobe',
    aspect: 0.62,
    rows: [
      { flex: 1, cells: [{ id: 'w-shelf', label: '위 선반', labelEn: 'Top shelf', kind: 'shelf' }] },
      {
        flex: 3,
        cells: [
          { id: 'w-hang-l', label: '왼쪽 옷 거는 칸', labelEn: 'Hanging area, left', kind: 'shelf' },
          { id: 'w-hang-r', label: '오른쪽 옷 거는 칸', labelEn: 'Hanging area, right', kind: 'shelf' },
        ],
      },
      { flex: 1, cells: [{ id: 'w-drawer', label: '아래 서랍', labelEn: 'Bottom drawer', kind: 'drawer' }] },
    ],
  },
  {
    id: 'closet',
    legacy: true,
    name: '붙박이장 (문 기준)',
    nameEn: 'Built-in closet (by door)',
    aspect: 0.8,
    rows: [
      {
        flex: 1,
        cells: [
          { id: 'top-l', label: '왼쪽 윗칸', labelEn: 'Top left', kind: 'door' },
          { id: 'top-r', label: '오른쪽 윗칸', labelEn: 'Top right', kind: 'door' },
        ],
      },
      {
        flex: 3,
        cells: [
          { id: 'left', label: '왼쪽 문', labelEn: 'Left door', kind: 'door' },
          { id: 'right', label: '오른쪽 문', labelEn: 'Right door', kind: 'door' },
        ],
      },
    ],
  },
  {
    id: 'wardrobe',
    legacy: true,
    name: '옷장 (문 기준)',
    nameEn: 'Wardrobe (by door)',
    aspect: 0.62,
    rows: [
      {
        flex: 4,
        cells: [
          { id: 'left', label: '왼쪽 문', labelEn: 'Left door', kind: 'door' },
          { id: 'right', label: '오른쪽 문', labelEn: 'Right door', kind: 'door' },
        ],
      },
      { flex: 1, cells: [{ id: 'drawer', label: '아래 서랍', labelEn: 'Bottom drawer', kind: 'drawer' }] },
    ],
  },
  { id: 'drawers-3', name: '서랍장 3단', nameEn: '3-drawer chest', aspect: 1.15, rows: drawers(3) },
  { id: 'drawers-5', name: '서랍장 5단', nameEn: '5-drawer chest', aspect: 0.75, rows: drawers(5) },
  { id: 'drawers-4', name: '서랍장 4단', nameEn: '4-drawer chest', aspect: 0.95, rows: drawers(4) },
  {
    id: 'drawers-wide',
    name: '와이드 서랍장',
    nameEn: 'Wide dresser',
    aspect: 1.6,
    rows: [1, 2, 3].map((r) => ({
      flex: 1,
      cells: [
        { id: `${r}-l`, label: `${r}단 왼쪽`, labelEn: `Drawer ${r} left`, kind: 'drawer' as const },
        { id: `${r}-r`, label: `${r}단 오른쪽`, labelEn: `Drawer ${r} right`, kind: 'drawer' as const },
      ],
    })),
  },
  { id: 'shelf-2', name: '선반 2칸', nameEn: '2-tier shelf', aspect: 1.1, rows: shelves(2) },
  { id: 'shelf-3', name: '선반 3칸', nameEn: '3-tier shelf', aspect: 0.75, rows: shelves(3) },
  { id: 'shelf-4', name: '책장 · 선반 4칸', nameEn: 'Bookcase · 4 shelves', aspect: 0.55, rows: shelves(4) },
  {
    id: 'cubby-6',
    name: '칸막이 수납장',
    nameEn: 'Cubby organizer',
    aspect: 0.9,
    rows: [1, 2, 3].map((r) => ({
      flex: 1,
      cells: [
        { id: `${r}-l`, label: `${r}층 왼쪽`, labelEn: `Row ${r} left`, kind: 'shelf' as const },
        { id: `${r}-r`, label: `${r}층 오른쪽`, labelEn: `Row ${r} right`, kind: 'shelf' as const },
      ],
    })),
  },
  {
    id: 'cabinet',
    name: '서랍 + 문 수납장',
    nameEn: 'Cabinet with drawers',
    aspect: 1,
    rows: [
      {
        flex: 1,
        cells: [
          { id: 'drawer-l', label: '왼쪽 서랍', labelEn: 'Left drawer', kind: 'drawer' },
          { id: 'drawer-r', label: '오른쪽 서랍', labelEn: 'Right drawer', kind: 'drawer' },
        ],
      },
      {
        flex: 2,
        cells: [
          { id: 'left', label: '왼쪽 문', labelEn: 'Left door', kind: 'door' },
          { id: 'right', label: '오른쪽 문', labelEn: 'Right door', kind: 'door' },
        ],
      },
    ],
  },
  {
    id: 'underbed',
    name: '침대 밑 서랍',
    nameEn: 'Under-bed drawers',
    aspect: 2.6,
    rows: [
      {
        flex: 1,
        cells: [
          { id: 'left', label: '왼쪽 서랍', labelEn: 'Left drawer', kind: 'drawer' },
          { id: 'right', label: '오른쪽 서랍', labelEn: 'Right drawer', kind: 'drawer' },
        ],
      },
    ],
  },
  {
    id: 'top-shelf',
    name: '높은 선반 · 상부장',
    nameEn: 'High shelf · wall cabinet',
    aspect: 2.2,
    rows: [
      {
        flex: 1,
        cells: [
          { id: 'left', label: '왼쪽', labelEn: 'Left', kind: 'shelf' },
          { id: 'mid', label: '가운데', labelEn: 'Middle', kind: 'shelf' },
          { id: 'right', label: '오른쪽', labelEn: 'Right', kind: 'shelf' },
        ],
      },
    ],
  },
  {
    id: 'tall-cabinet',
    name: '키 큰 수납장',
    nameEn: 'Tall cabinet',
    aspect: 0.45,
    rows: [
      { flex: 1, cells: [{ id: 'top', label: '윗문', labelEn: 'Upper door', kind: 'door' }] },
      { flex: 2, cells: [{ id: 'bottom', label: '아랫문', labelEn: 'Lower door', kind: 'door' }] },
    ],
  },
  {
    id: 'shoe',
    name: '신발장',
    nameEn: 'Shoe cabinet',
    aspect: 0.7,
    rows: [
      {
        flex: 1,
        cells: [
          { id: 'top-l', label: '위 왼쪽', labelEn: 'Top left', kind: 'door' },
          { id: 'top-r', label: '위 오른쪽', labelEn: 'Top right', kind: 'door' },
        ],
      },
      {
        flex: 1,
        cells: [
          { id: 'bottom-l', label: '아래 왼쪽', labelEn: 'Bottom left', kind: 'door' },
          { id: 'bottom-r', label: '아래 오른쪽', labelEn: 'Bottom right', kind: 'door' },
        ],
      },
    ],
  },
  {
    id: 'sink-base',
    name: '싱크대 하부장',
    nameEn: 'Sink base cabinet',
    aspect: 1.8,
    rows: [
      {
        flex: 1,
        cells: [
          { id: 'drawer-l', label: '왼쪽 서랍', labelEn: 'Left drawer', kind: 'drawer' },
          { id: 'drawer-r', label: '오른쪽 서랍', labelEn: 'Right drawer', kind: 'drawer' },
        ],
      },
      {
        flex: 2.5,
        cells: [
          { id: 'left', label: '왼쪽 문', labelEn: 'Left door', kind: 'door' },
          { id: 'mid', label: '가운데 문', labelEn: 'Middle door', kind: 'door' },
          { id: 'right', label: '오른쪽 문', labelEn: 'Right door', kind: 'door' },
        ],
      },
    ],
  },
  {
    id: 'hanger',
    name: '행거 · 드레스룸',
    nameEn: 'Clothes rack · dressing room',
    aspect: 1.1,
    rows: [
      { flex: 1, cells: [{ id: 'top', label: '위 선반', labelEn: 'Top shelf', kind: 'shelf' }] },
      { flex: 3, cells: [{ id: 'hang', label: '걸린 옷', labelEn: 'Hanging clothes', kind: 'shelf' }] },
      { flex: 1, cells: [{ id: 'floor', label: '아래 바닥', labelEn: 'Floor', kind: 'shelf' }] },
    ],
  },
  {
    id: 'tv-stand',
    name: 'TV장 · 거실장',
    nameEn: 'TV stand',
    aspect: 3,
    rows: [
      {
        flex: 1,
        cells: [
          { id: 'left', label: '왼쪽 서랍', labelEn: 'Left drawer', kind: 'drawer' },
          { id: 'mid', label: '가운데 칸', labelEn: 'Middle shelf', kind: 'shelf' },
          { id: 'right', label: '오른쪽 서랍', labelEn: 'Right drawer', kind: 'drawer' },
        ],
      },
    ],
  },
  {
    id: 'boxes-3',
    name: '리빙박스 3단',
    nameEn: '3 stacked storage boxes',
    aspect: 1.2,
    rows: [1, 2, 3].map((r) => ({ flex: 1, cells: [{ id: `b${r}`, label: `${r}번째 박스`, labelEn: `Box ${r}`, kind: 'drawer' as const }] })),
  },
];

export function getFurniture(id: string | null | undefined) {
  return id ? FURNITURE.find((f) => f.id === id) : undefined;
}

export function findCell(furnitureId: string | null | undefined, cellId: string | null | undefined) {
  if (!cellId) return undefined;
  for (const row of getFurniture(furnitureId)?.rows ?? []) {
    const cell = row.cells.find((c) => c.id === cellId);
    if (cell) return cell;
  }
  return undefined;
}

/** 화면 언어에 맞는 수납장 이름 */
export function furnitureName(preset: FurniturePreset, language: Language) {
  return language === 'en' ? preset.nameEn : preset.name;
}

/** 화면 언어에 맞는 칸 이름 */
export function cellLabel(cell: FurnitureCell, language: Language) {
  return language === 'en' ? cell.labelEn : cell.label;
}

/** "안방 › 서랍장 › 2단" */
export function placeLabel(roomName: string | undefined, spotName: string, cellLabel?: string) {
  return [roomName, spotName, cellLabel].filter(Boolean).join(' › ');
}
