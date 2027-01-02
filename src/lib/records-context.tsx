import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { mergeRecords, mergeWanted } from './backup';
import { findCell } from './furniture';
import { isGhostRecord } from './ghost-records';
import { deletePhoto } from './photos';
import { loadRecords, loadWanted, saveRecords, saveWanted } from './storage';
import type { StashRecord, WantedItem } from './types';

type RecordsApi = {
  ready: boolean;
  records: StashRecord[];
  wanted: WantedItem[];
  getRecord: (id: string) => StashRecord | undefined;
  createRecord: (data: Partial<StashRecord>) => StashRecord;
  updateRecord: (id: string, patch: Partial<StashRecord>) => void;
  deleteRecord: (id: string) => void;
  confirmRecord: (id: string) => void;
  recentLocations: string[];
  /** 최근에 쓴 위치 (핀 + 칸, 최신 순) */
  recentPlaces: RecentPlace[];
  /**
   * 핀 이름·그림이 바뀌면 그 핀을 쓰는 기록의 위치 이름도 바꿔요.
   * base는 "안방 › 서랍장"이고, 칸 이름은 여기서 붙여요. 새 그림에 없는 칸은 지워요.
   * base가 null이면 핀이 지워진 거라 위치 이름만 남겨요.
   */
  relabelSpot: (spotId: string, base: string | null, furnitureId?: string | null) => void;
  /** recordId: 검색에 나온 기록이 그 자리에 없었으면 그 기록. 찾았을 때 새 기록 대신 이걸 고쳐요 */
  addWanted: (query: string, recordId?: string) => void;
  removeWanted: (query: string) => void;
  /** 찾는 중인 건 그대로 두고 홈 카드만 잠시 접어요 */
  snoozeWanted: (query: string, until: number) => void;
  /** "이 물건이 맞나요?"에 아니라고 한 기록을 적어 둬요 */
  rejectWantedMatch: (query: string, recordId: string) => void;
  /** 백업에서 불러온 기록·찾는 중을 더해요. 폰에 이미 있는 건(같은 id·검색어) 그대로 둬요 */
  importRecords: (records: StashRecord[], wanted: WantedItem[]) => void;
};

export type RecentPlace = { spotId: string; cellId: string | null };

const RecordsContext = createContext<RecordsApi | null>(null);

export function newId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function RecordsProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [records, setRecords] = useState<StashRecord[]>([]);
  const [wanted, setWanted] = useState<WantedItem[]>([]);
  // 저장은 마지막 상태 기준으로 해요 (연속 수정 시 덮어쓰기 방지)
  const recordsRef = useRef(records);

  useEffect(() => {
    Promise.all([loadRecords(), loadWanted()]).then(([loaded, w]) => {
      // 앱이 꺼지는 바람에 AI 응답을 못 받은 기록은 실패로 보여줘요 (계속 도는 표시 방지)
      const r = loaded.filter((x) => !isGhostRecord(x)).map((x) => (x.aiStatus === 'pending' ? { ...x, aiStatus: 'failed' as const } : x));
      recordsRef.current = r;
      setRecords(r);
      setWanted(w);
      setReady(true);
      if (r.length !== loaded.length) saveRecords(r);
    });
  }, []);

  const commit = useCallback((next: StashRecord[]) => {
    recordsRef.current = next;
    setRecords(next);
    saveRecords(next);
  }, []);

  const getRecord = useCallback((id: string) => recordsRef.current.find((r) => r.id === id), []);

  const createRecord = useCallback(
    (data: Partial<StashRecord>) => {
      const record: StashRecord = {
        id: newId(),
        itemPhotoUri: null,
        locationPhotoUri: null,
        tags: [],
        memo: '',
        location: '',
        status: 'pending_location',
        createdAt: Date.now(),
        confirmedAt: null,
        ...data,
      };
      commit([record, ...recordsRef.current]);
      return record;
    },
    [commit],
  );

  const updateRecord = useCallback(
    (id: string, patch: Partial<StashRecord>) => {
      commit(recordsRef.current.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    },
    [commit],
  );

  const deleteRecord = useCallback(
    (id: string) => {
      const record = recordsRef.current.find((r) => r.id === id);
      commit(recordsRef.current.filter((r) => r.id !== id));
      deletePhoto(record?.itemPhotoUri);
      deletePhoto(record?.locationPhotoUri);
    },
    [commit],
  );

  const confirmRecord = useCallback(
    (id: string) => updateRecord(id, { confirmedAt: Date.now() }),
    [updateRecord],
  );

  const recentLocations = useMemo(() => {
    const seen: string[] = [];
    for (const r of records) {
      if (r.location && !seen.includes(r.location)) seen.push(r.location);
      if (seen.length >= 5) break;
    }
    return seen;
  }, [records]);

  const recentPlaces = useMemo(() => {
    const seen: RecentPlace[] = [];
    for (const r of records) {
      if (!r.spotId) continue;
      const cellId = r.cellId ?? null;
      if (!seen.some((p) => p.spotId === r.spotId && p.cellId === cellId)) seen.push({ spotId: r.spotId, cellId });
      if (seen.length >= 5) break;
    }
    return seen;
  }, [records]);

  const relabelSpot = useCallback(
    (spotId: string, base: string | null, furnitureId?: string | null) => {
      if (!recordsRef.current.some((r) => r.spotId === spotId)) return;
      commit(
        recordsRef.current.map((r) => {
          if (r.spotId !== spotId) return r;
          if (base === null) return { ...r, spotId: null, cellId: null };
          const cell = findCell(furnitureId, r.cellId);
          return { ...r, cellId: cell ? r.cellId : null, location: cell ? `${base} › ${cell.label}` : base };
        }),
      );
    },
    [commit],
  );

  const addWanted = useCallback((query: string, recordId?: string) => {
    setWanted((prev) => {
      const item: WantedItem = { query, createdAt: Date.now(), ...(recordId ? { recordId } : {}) };
      const next = [item, ...prev.filter((w) => w.query !== query)];
      saveWanted(next);
      return next;
    });
  }, []);

  const removeWanted = useCallback((query: string) => {
    setWanted((prev) => {
      const next = prev.filter((w) => w.query !== query);
      saveWanted(next);
      return next;
    });
  }, []);

  const snoozeWanted = useCallback((query: string, until: number) => {
    setWanted((prev) => {
      const next = prev.map((w) => (w.query === query ? { ...w, snoozedUntil: until } : w));
      saveWanted(next);
      return next;
    });
  }, []);

  const rejectWantedMatch = useCallback((query: string, recordId: string) => {
    setWanted((prev) => {
      const next = prev.map((w) =>
        w.query === query ? { ...w, rejectedIds: [...(w.rejectedIds ?? []), recordId] } : w,
      );
      saveWanted(next);
      return next;
    });
  }, []);

  const importRecords = useCallback(
    (incoming: StashRecord[], incomingWanted: WantedItem[]) => {
      const next = mergeRecords(recordsRef.current, incoming);
      if (next !== recordsRef.current) commit(next);
      setWanted((prev) => {
        const merged = mergeWanted(prev, incomingWanted);
        if (merged !== prev) saveWanted(merged);
        return merged;
      });
    },
    [commit],
  );

  const value = useMemo(
    () => ({
      ready,
      records,
      wanted,
      getRecord,
      createRecord,
      updateRecord,
      deleteRecord,
      confirmRecord,
      recentLocations,
      recentPlaces,
      relabelSpot,
      addWanted,
      removeWanted,
      snoozeWanted,
      rejectWantedMatch,
      importRecords,
    }),
    [ready, records, wanted, getRecord, createRecord, updateRecord, deleteRecord, confirmRecord, recentLocations, recentPlaces, relabelSpot, addWanted, removeWanted, snoozeWanted, rejectWantedMatch, importRecords],
  );

  return <RecordsContext.Provider value={value}>{children}</RecordsContext.Provider>;
}

export function useRecords() {
  const ctx = useContext(RecordsContext);
  if (!ctx) throw new Error('useRecords must be used inside RecordsProvider');
  return ctx;
}
