import AsyncStorage from '@react-native-async-storage/async-storage';

import { rebaseRecords, rebaseRooms } from './photo-path';
import { photosDir } from './photos';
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

// 사진 경로는 불러올 때마다 지금 앱 폴더 기준으로 맞춰요. iOS는 업데이트 뒤 앱 폴더 경로가 바뀔 수 있어요.
export async function loadRecords() {
  const records = await readJson<StashRecord[]>(RECORDS_KEY, []);
  const dir = photosDir();
  return dir ? rebaseRecords(records, dir) : records;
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

export async function loadPlaces() {
  const data = await readJson<PlacesData>(PLACES_KEY, { rooms: [], spots: [] });
  const dir = photosDir();
  return dir ? { ...data, rooms: rebaseRooms(data.rooms ?? [], dir) } : data;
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
