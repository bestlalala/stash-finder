export type RecordStatus = 'pending_location' | 'complete';

/** 한 번의 "넣어두기" 기록: 물건 사진(선택) + 위치 사진 + 태그 */
export type StashRecord = {
  id: string;
  itemPhotoUri: string | null;
  locationPhotoUri: string | null;
  tags: string[];
  memo: string;
  /** 화면에 보여주는 위치 이름. 핀을 고르면 "안방 › 붙박이장"처럼 채워져요 */
  location: string;
  /** 방 사진 위 핀. 없으면 위치 미정이거나 예전 기록이에요 */
  spotId?: string | null;
  /** 핀에 수납장 그림이 있으면 그 안의 칸 (예: 서랍 2단) */
  cellId?: string | null;
  status: RecordStatus;
  /**
   * AI 태깅 상태. 예전 기록엔 없어요.
   * - pending: 서버에 물어보는 중
   * - done: 끝남
   * - skipped: 무료 한도를 다 써서 건너뜀
   * - failed: 네트워크·서버 문제로 못 함
   */
  aiStatus?: 'pending' | 'done' | 'skipped' | 'failed';
  /** AI가 본 사진 종류. container면 안이 안 보이는 수납함이라 메모를 권해요 */
  aiKind?: 'items' | 'container' | 'place';
  /** 상자·가방에 적힌 글씨 (검색에 써요) */
  labelText?: string;
  /** AI가 적은 다른 이름 (검색에만 써요). 예전 기록엔 없어요 */
  aliases?: string[];
  /** 안 보이는 내용물 추측. 눌러야 메모에 들어가요 */
  aiGuesses?: string[];
  /** AI가 권하는 메모 질문 */
  memoPrompt?: string;
  createdAt: number;
  /** 검색 결과에서 "여기 있었어요"를 누른 마지막 시각 */
  confirmedAt: number | null;
  /**
   * 꺼내 쓰는 중이면 꺼낸 시각. 예전 기록엔 없고, 없으면 넣어 둔 상태예요.
   * 위치(location·spotId·cellId)는 지우지 않고 '원래 자리'로 남겨 둬서 다시 넣을 때 바로 써요.
   */
  takenOutAt?: number | null;
};

/** 검색했지만 기록이 없어서 "찾으면 알려주세요"로 남긴 검색어 */
export type WantedItem = {
  query: string;
  createdAt: number;
  /** 홈 카드에서 "아직요"를 누르면 이 시각까지 카드를 접어요. 예전 데이터엔 없어요 */
  snoozedUntil?: number;
  /** "이 물건이 맞나요?"에 아니라고 한 기록. 다시 묻지 않아요 */
  rejectedIds?: string[];
  /**
   * 검색에서 기록은 있었는데 그 자리에 없어서 남긴 거면 그 기록 id. 예전 데이터엔 없어요.
   * 있으면 찾았을 때 새 기록을 만들지 않고 이 기록을 고쳐요.
   */
  recordId?: string;
};

/**
 * 방. 두 가지 방식 중 하나를 골라요.
 * - photo: 방 전체 사진 위에 핀을 꽂아요
 * - drawing: 사진 없이 미리 그려둔 수납장 그림만 늘어놓아요
 */
export type RoomMode = 'photo' | 'drawing';

export type Room = {
  id: string;
  name: string;
  /** 예전 데이터엔 없어요. 없으면 photo로 봐요 */
  mode?: RoomMode;
  photoUri: string | null;
  createdAt: number;
};

/** 수납장 하나. 사진 방에선 사진 위 핀, 그림 방에선 그림 카드로 보여요 */
export type Spot = {
  id: string;
  roomId: string;
  name: string;
  /** 사진 기준 0~1 비율. 그림 방이면 null */
  x: number | null;
  y: number | null;
  /** 미리 그려둔 수납장 모양 id (lib/furniture.ts). 없으면 칸 없이 통째로 */
  furniture?: string | null;
  /**
   * 그림 방 배치 캔버스에서 수납장 중심의 0~1 비율 (lib/room-layout.ts).
   * 사진 핀 좌표(x, y)와 따로 둬서 방 방식을 바꿔도 서로 안 섞여요. 없으면 빈자리에 자동으로 놓아요.
   */
  layoutX?: number | null;
  layoutY?: number | null;
  /** 캔버스에서 수납장 크기 (캔버스 가로·세로 대비 0~1). 없으면 그림 모양대로의 기본 크기 */
  layoutW?: number | null;
  layoutH?: number | null;
};
