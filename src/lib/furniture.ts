/**
 * 미리 그려둔 수납장 모양들. 사용자는 집에 있는 것과 비슷한 걸 골라요.
 * 칸(cell)마다 id가 있어서 기록이 "서랍장 › 2단"처럼 칸까지 가리킬 수 있어요.
 * 한 번 내보낸 프리셋의 id와 칸 id는 바꾸지 마세요 (저장된 기록이 그 id를 써요).
 */

export type CellKind = 'shelf' | 'drawer' | 'door';

export type FurnitureCell = { id: string; label: string; kind: CellKind; flex?: number };

export type FurnitureRow = { flex: number; cells: FurnitureCell[] };

export type FurniturePreset = {
  id: string;
  name: string;
  /** 가로 ÷ 세로 */
  aspect: number;
  rows: FurnitureRow[];
};

const drawers = (n: number): FurnitureRow[] =>
  Array.from({ length: n }, (_, i) => ({ flex: 1, cells: [{ id: `d${i + 1}`, label: `${i + 1}단`, kind: 'drawer' as const }] }));

const shelves = (n: number): FurnitureRow[] =>
  Array.from({ length: n }, (_, i) => ({ flex: 1, cells: [{ id: `s${i + 1}`, label: `${i + 1}칸`, kind: 'shelf' as const }] }));

export const FURNITURE: FurniturePreset[] = [
  {
    id: 'closet',
    name: '붙박이장',
    aspect: 0.8,
    rows: [
      {
        flex: 1,
        cells: [
          { id: 'top-l', label: '왼쪽 윗칸', kind: 'door' },
          { id: 'top-r', label: '오른쪽 윗칸', kind: 'door' },
        ],
      },
      {
        flex: 3,
        cells: [
          { id: 'left', label: '왼쪽 문', kind: 'door' },
          { id: 'right', label: '오른쪽 문', kind: 'door' },
        ],
      },
    ],
  },
  {
    id: 'wardrobe',
    name: '옷장',
    aspect: 0.62,
    rows: [
      {
        flex: 4,
        cells: [
          { id: 'left', label: '왼쪽 문', kind: 'door' },
          { id: 'right', label: '오른쪽 문', kind: 'door' },
        ],
      },
      { flex: 1, cells: [{ id: 'drawer', label: '아래 서랍', kind: 'drawer' }] },
    ],
  },
  { id: 'drawers-3', name: '서랍장 3단', aspect: 1.15, rows: drawers(3) },
  { id: 'drawers-5', name: '서랍장 5단', aspect: 0.75, rows: drawers(5) },
  { id: 'drawers-4', name: '서랍장 4단', aspect: 0.95, rows: drawers(4) },
  {
    id: 'drawers-wide',
    name: '와이드 서랍장',
    aspect: 1.6,
    rows: [1, 2, 3].map((r) => ({
      flex: 1,
      cells: [
        { id: `${r}-l`, label: `${r}단 왼쪽`, kind: 'drawer' as const },
        { id: `${r}-r`, label: `${r}단 오른쪽`, kind: 'drawer' as const },
      ],
    })),
  },
  { id: 'shelf-2', name: '선반 2칸', aspect: 1.1, rows: shelves(2) },
  { id: 'shelf-3', name: '선반 3칸', aspect: 0.75, rows: shelves(3) },
  { id: 'shelf-4', name: '책장 · 선반 4칸', aspect: 0.55, rows: shelves(4) },
  {
    id: 'cubby-6',
    name: '칸막이 수납장',
    aspect: 0.9,
    rows: [1, 2, 3].map((r) => ({
      flex: 1,
      cells: [
        { id: `${r}-l`, label: `${r}층 왼쪽`, kind: 'shelf' as const },
        { id: `${r}-r`, label: `${r}층 오른쪽`, kind: 'shelf' as const },
      ],
    })),
  },
  {
    id: 'cabinet',
    name: '서랍 + 문 수납장',
    aspect: 1,
    rows: [
      {
        flex: 1,
        cells: [
          { id: 'drawer-l', label: '왼쪽 서랍', kind: 'drawer' },
          { id: 'drawer-r', label: '오른쪽 서랍', kind: 'drawer' },
        ],
      },
      {
        flex: 2,
        cells: [
          { id: 'left', label: '왼쪽 문', kind: 'door' },
          { id: 'right', label: '오른쪽 문', kind: 'door' },
        ],
      },
    ],
  },
  {
    id: 'underbed',
    name: '침대 밑 서랍',
    aspect: 2.6,
    rows: [
      {
        flex: 1,
        cells: [
          { id: 'left', label: '왼쪽 서랍', kind: 'drawer' },
          { id: 'right', label: '오른쪽 서랍', kind: 'drawer' },
        ],
      },
    ],
  },
  {
    id: 'top-shelf',
    name: '높은 선반 · 상부장',
    aspect: 2.2,
    rows: [
      {
        flex: 1,
        cells: [
          { id: 'left', label: '왼쪽', kind: 'shelf' },
          { id: 'mid', label: '가운데', kind: 'shelf' },
          { id: 'right', label: '오른쪽', kind: 'shelf' },
        ],
      },
    ],
  },
  {
    id: 'tall-cabinet',
    name: '키 큰 수납장',
    aspect: 0.45,
    rows: [
      { flex: 1, cells: [{ id: 'top', label: '윗문', kind: 'door' }] },
      { flex: 2, cells: [{ id: 'bottom', label: '아랫문', kind: 'door' }] },
    ],
  },
  {
    id: 'shoe',
    name: '신발장',
    aspect: 0.7,
    rows: [
      {
        flex: 1,
        cells: [
          { id: 'top-l', label: '위 왼쪽', kind: 'door' },
          { id: 'top-r', label: '위 오른쪽', kind: 'door' },
        ],
      },
      {
        flex: 1,
        cells: [
          { id: 'bottom-l', label: '아래 왼쪽', kind: 'door' },
          { id: 'bottom-r', label: '아래 오른쪽', kind: 'door' },
        ],
      },
    ],
  },
  {
    id: 'sink-base',
    name: '싱크대 하부장',
    aspect: 1.8,
    rows: [
      {
        flex: 1,
        cells: [
          { id: 'drawer-l', label: '왼쪽 서랍', kind: 'drawer' },
          { id: 'drawer-r', label: '오른쪽 서랍', kind: 'drawer' },
        ],
      },
      {
        flex: 2.5,
        cells: [
          { id: 'left', label: '왼쪽 문', kind: 'door' },
          { id: 'mid', label: '가운데 문', kind: 'door' },
          { id: 'right', label: '오른쪽 문', kind: 'door' },
        ],
      },
    ],
  },
  {
    id: 'hanger',
    name: '행거 · 드레스룸',
    aspect: 1.1,
    rows: [
      { flex: 1, cells: [{ id: 'top', label: '위 선반', kind: 'shelf' }] },
      { flex: 3, cells: [{ id: 'hang', label: '걸린 옷', kind: 'shelf' }] },
      { flex: 1, cells: [{ id: 'floor', label: '아래 바닥', kind: 'shelf' }] },
    ],
  },
  {
    id: 'tv-stand',
    name: 'TV장 · 거실장',
    aspect: 3,
    rows: [
      {
        flex: 1,
        cells: [
          { id: 'left', label: '왼쪽 서랍', kind: 'drawer' },
          { id: 'mid', label: '가운데 칸', kind: 'shelf' },
          { id: 'right', label: '오른쪽 서랍', kind: 'drawer' },
        ],
      },
    ],
  },
  {
    id: 'boxes-3',
    name: '리빙박스 3단',
    aspect: 1.2,
    rows: [1, 2, 3].map((r) => ({ flex: 1, cells: [{ id: `b${r}`, label: `${r}번째 박스`, kind: 'drawer' as const }] })),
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

/** "안방 › 서랍장 › 2단" */
export function placeLabel(roomName: string | undefined, spotName: string, cellLabel?: string) {
  return [roomName, spotName, cellLabel].filter(Boolean).join(' › ');
}
