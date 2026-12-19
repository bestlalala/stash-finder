import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Room, Spot, StashRecord, WantedItem } from './types';

// MVP는 기기 안에만 저장해요. 서버(Supabase 등)를 붙일 때 이 파일만 바꾸면 돼요.
const RECORDS_KEY = 'stash/records/v1';
const WANTED_KEY = 'stash/wanted/v1';

async function readJson<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadRecords() {
  return readJson<StashRecord[]>(RECORDS_KEY, []);
}

export function saveRecords(records: StashRecord[]) {
  return AsyncStorage.setItem(RECORDS_KEY, JSON.stringify(records));
}

export function loadWanted() {
  return readJson<WantedItem[]>(WANTED_KEY, []);
}

export function saveWanted(items: WantedItem[]) {
  return AsyncStorage.setItem(WANTED_KEY, JSON.stringify(items));
}

const PLACES_KEY = 'stash/places/v1';

export type PlacesData = { rooms: Room[]; spots: Spot[] };

export function loadPlaces() {
  return readJson<PlacesData>(PLACES_KEY, { rooms: [], spots: [] });
}

export function savePlaces(data: PlacesData) {
  return AsyncStorage.setItem(PLACES_KEY, JSON.stringify(data));
}

const MUNG_KEY = 'stash/mung/v1';

/** 뭉치가 한 말 중 "나중에"로 숨긴 것 (말 id → 이 시각까지 숨김) */
export function loadMungHidden() {
  return readJson<Record<string, number>>(MUNG_KEY, {});
}

export function saveMungHidden(hidden: Record<string, number>) {
  return AsyncStorage.setItem(MUNG_KEY, JSON.stringify(hidden));
}
