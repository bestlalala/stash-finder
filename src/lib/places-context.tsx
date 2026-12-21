import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { mergePlaces } from './backup';
import { findCell, placeLabel } from './furniture';
import { newId } from './records-context';
import { loadPlaces, savePlaces, type PlacesData } from './storage';
import type { Room, RoomMode, Spot } from './types';

export function roomMode(room: Room): RoomMode {
  return room.mode ?? 'photo';
}

export type NewSpot = { name: string; x: number | null; y: number | null; furniture: string | null };

type PlacesApi = {
  ready: boolean;
  rooms: Room[];
  spots: Spot[];
  getRoom: (id: string) => Room | undefined;
  getSpot: (id: string | null | undefined) => Spot | undefined;
  spotsIn: (roomId: string) => Spot[];
  /** "안방 › 붙박이장", 칸이 있으면 "안방 › 서랍장 › 2단" */
  spotLabel: (id: string | null | undefined, cellId?: string | null) => string | null;
  addRoom: (name: string, mode: RoomMode, photoUri: string | null) => Room;
  updateRoom: (id: string, patch: Partial<Omit<Room, 'id'>>) => void;
  deleteRoom: (id: string) => void;
  addSpot: (roomId: string, spot: NewSpot) => Spot;
  updateSpot: (id: string, patch: Partial<Omit<Spot, 'id' | 'roomId'>>) => void;
  deleteSpot: (id: string) => void;
  /** 백업에서 불러온 방·수납장을 더해요. 폰에 이미 있는 건(같은 id) 그대로 둬요 */
  importPlaces: (rooms: Room[], spots: Spot[]) => void;
};

const PlacesContext = createContext<PlacesApi | null>(null);

export function PlacesProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<PlacesData>({ rooms: [], spots: [] });
  const dataRef = useRef(data);

  useEffect(() => {
    loadPlaces().then((d) => {
      dataRef.current = d;
      setData(d);
      setReady(true);
    });
  }, []);

  const commit = useCallback((next: PlacesData) => {
    dataRef.current = next;
    setData(next);
    savePlaces(next);
  }, []);

  // 상태(data)에서 찾고 data에 의존해요. ref만 읽는 고정 콜백이면 React Compiler가 `getSpot(id)` 결과를
  // 콜백·인자 기준으로 메모해서, 불러오기 전의 undefined가 그대로 남아요 (새로고침 시 '찾을 수 없어요', #38).
  const getRoom = useCallback((id: string) => data.rooms.find((r) => r.id === id), [data.rooms]);
  const getSpot = useCallback(
    (id: string | null | undefined) => (id ? data.spots.find((s) => s.id === id) : undefined),
    [data.spots],
  );
  const spotsIn = useCallback((roomId: string) => data.spots.filter((s) => s.roomId === roomId), [data.spots]);

  const spotLabel = useCallback(
    (id: string | null | undefined, cellId?: string | null) => {
      const spot = id ? data.spots.find((s) => s.id === id) : undefined;
      if (!spot) return null;
      const room = data.rooms.find((r) => r.id === spot.roomId);
      return placeLabel(room?.name, spot.name, findCell(spot.furniture, cellId)?.label);
    },
    [data],
  );

  const addRoom = useCallback(
    (name: string, mode: RoomMode, photoUri: string | null) => {
      const room: Room = { id: newId(), name, mode, photoUri, createdAt: Date.now() };
      commit({ ...dataRef.current, rooms: [...dataRef.current.rooms, room] });
      return room;
    },
    [commit],
  );

  const updateRoom = useCallback(
    (id: string, patch: Partial<Omit<Room, 'id'>>) => {
      const d = dataRef.current;
      commit({ ...d, rooms: d.rooms.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
    },
    [commit],
  );

  const deleteRoom = useCallback(
    (id: string) => {
      const d = dataRef.current;
      commit({ rooms: d.rooms.filter((r) => r.id !== id), spots: d.spots.filter((s) => s.roomId !== id) });
    },
    [commit],
  );

  const addSpot = useCallback(
    (roomId: string, input: NewSpot) => {
      const spot: Spot = { id: newId(), roomId, ...input };
      commit({ ...dataRef.current, spots: [...dataRef.current.spots, spot] });
      return spot;
    },
    [commit],
  );

  const updateSpot = useCallback(
    (id: string, patch: Partial<Omit<Spot, 'id' | 'roomId'>>) => {
      const d = dataRef.current;
      commit({ ...d, spots: d.spots.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
    },
    [commit],
  );

  const deleteSpot = useCallback(
    (id: string) => {
      const d = dataRef.current;
      commit({ ...d, spots: d.spots.filter((s) => s.id !== id) });
    },
    [commit],
  );

  const importPlaces = useCallback(
    (rooms: Room[], spots: Spot[]) => {
      if (!rooms.length && !spots.length) return;
      commit(mergePlaces(dataRef.current, { rooms, spots }));
    },
    [commit],
  );

  const value = useMemo(
    () => ({
      ready,
      rooms: data.rooms,
      spots: data.spots,
      getRoom,
      getSpot,
      spotsIn,
      spotLabel,
      addRoom,
      updateRoom,
      deleteRoom,
      addSpot,
      updateSpot,
      deleteSpot,
      importPlaces,
    }),
    [ready, data, getRoom, getSpot, spotsIn, spotLabel, addRoom, updateRoom, deleteRoom, addSpot, updateSpot, deleteSpot, importPlaces],
  );

  return <PlacesContext.Provider value={value}>{children}</PlacesContext.Provider>;
}

export function usePlaces() {
  const ctx = useContext(PlacesContext);
  if (!ctx) throw new Error('usePlaces must be used inside PlacesProvider');
  return ctx;
}
