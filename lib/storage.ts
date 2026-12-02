import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage } from 'zustand/middleware';

/** All AsyncStorage keys are namespaced so sign-out can clear exactly ours. */
export const STORAGE_PREFIX = 'quacky:';

export const storageKey = (name: string) => `${STORAGE_PREFIX}${name}`;

/** JSON storage for zustand `persist`, backed by AsyncStorage. */
export const asyncJSONStorage = createJSONStorage(() => AsyncStorage);

export async function readJSON<T>(name: string): Promise<T | null> {
  const raw = await AsyncStorage.getItem(storageKey(name));
  if (raw == null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function writeJSON(name: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(storageKey(name), JSON.stringify(value));
}

export async function removeKeys(names: string[]): Promise<void> {
  await AsyncStorage.multiRemove(names.map(storageKey));
}
