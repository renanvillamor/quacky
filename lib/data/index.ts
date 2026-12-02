import { useSessionStore, type SessionMode } from '@/features/auth/sessionStore';
import { localFastingRepository, localHabitRepository, localSettingsRepository } from './local';
import { remoteFastingRepository, remoteHabitRepository, remoteSettingsRepository } from './remote';
import type { FastingRepository, HabitRepository, SettingsRepository } from './types';

export * from './types';

export interface Repositories {
  fasting: FastingRepository;
  settings: SettingsRepository;
  habits: HabitRepository;
}

const local: Repositories = {
  fasting: localFastingRepository,
  settings: localSettingsRepository,
  habits: localHabitRepository,
};
const remote: Repositories = {
  fasting: remoteFastingRepository,
  settings: remoteSettingsRepository,
  habits: remoteHabitRepository,
};

export function repositoriesFor(mode: SessionMode): Repositories {
  return mode === 'signedIn' ? remote : local;
}

/** Repositories for the current session, outside React. */
export function getRepositories(): Repositories {
  return repositoriesFor(useSessionStore.getState().mode);
}

/** Repositories for the current session. Screens use this and never pick one themselves. */
export function useRepositories(): Repositories {
  return repositoriesFor(useSessionStore((s) => s.mode));
}

/** Part of React Query keys, so cached data never crosses between guest and account. */
export function useDataScope(): string {
  return useSessionStore((s) => (s.mode === 'signedIn' ? `user:${s.userId}` : 'guest'));
}
