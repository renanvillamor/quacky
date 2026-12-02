import * as Application from 'expo-application';
import { File, Paths } from 'expo-file-system';
import type { DownloadTask } from 'expo-file-system';
import { ActivityAction, ResultCode, startActivityAsync } from 'expo-intent-launcher';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

import { asyncJSONStorage, storageKey } from '@/lib/storage';
import { fetchLatestRelease, isNewer, UpdateError, type Release } from './github';

const OWNER = process.env.EXPO_PUBLIC_GITHUB_OWNER ?? '';
const REPO = process.env.EXPO_PUBLIC_GITHUB_REPO ?? '';
/** Automatic checks at most every 6 hours (GitHub allows 60 unauthenticated calls/hour). */
const AUTO_CHECK_MS = 6 * 3_600_000;
const APK_MIME = 'application/vnd.android.package-archive';
/** Intent.FLAG_GRANT_READ_URI_PERMISSION */
const FLAG_GRANT_READ_URI_PERMISSION = 0x1;

export type UpdatePhase =
  | 'idle'
  | 'checking'
  | 'upToDate'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'installing'
  | 'error';

interface UpdateState {
  phase: UpdatePhase;
  release: Release | null;
  /** 0..1 while downloading. */
  progress: number;
  error: string | null;
  sheetOpen: boolean;
  lastCheckedAt: number | null;
  /** The "allow installs" explanation has been shown once. */
  installHelpSeen: boolean;

  check: (opts?: { manual?: boolean }) => Promise<void>;
  autoCheck: () => Promise<void>;
  download: () => Promise<void>;
  cancelDownload: () => void;
  install: () => Promise<void>;
  openInstallSettings: () => Promise<void>;
  markInstallHelpSeen: () => void;
  closeSheet: () => void;
}

let task: DownloadTask | null = null;
let apkFile: File | null = null;

export const useUpdateStore = create<UpdateState>()(
  persist(
    immer((set, get) => ({
      phase: 'idle',
      release: null,
      progress: 0,
      error: null,
      sheetOpen: false,
      lastCheckedAt: null,
      installHelpSeen: false,

      check: async ({ manual = false } = {}) => {
        if (['checking', 'downloading', 'installing'].includes(get().phase)) return;
        set((s) => {
          s.phase = 'checking';
          s.error = null;
        });
        try {
          const release = await fetchLatestRelease(OWNER, REPO);
          const newer = isNewer(release.tag, Application.nativeApplicationVersion);
          set((s) => {
            s.lastCheckedAt = Date.now();
            s.release = newer ? release : null;
            s.phase = newer ? 'available' : 'upToDate';
            // Automatic checks only interrupt when there is something to show.
            s.sheetOpen = newer || manual;
          });
        } catch (e) {
          const quiet = !manual;
          set((s) => {
            s.phase = quiet ? 'idle' : 'error';
            s.error = e instanceof UpdateError ? e.message : 'Couldn’t check for updates. Try again later.';
            s.sheetOpen = !quiet;
            if (e instanceof UpdateError && e.kind !== 'offline') s.lastCheckedAt = Date.now();
          });
        }
      },

      autoCheck: async () => {
        const last = get().lastCheckedAt;
        if (last && Date.now() - last < AUTO_CHECK_MS) return;
        await get().check();
      },

      download: async () => {
        const release = get().release;
        if (!release) return;
        set((s) => {
          s.phase = 'downloading';
          s.progress = 0;
          s.error = null;
        });
        try {
          const dest = new File(Paths.cache, `quacky-${release.version}.apk`);
          if (dest.exists) dest.delete();
          task = File.createDownloadTask(release.apkUrl, dest, {
            onProgress: ({ bytesWritten, totalBytes }) => {
              const total = totalBytes > 0 ? totalBytes : release.apkSize;
              set((s) => {
                s.progress = total > 0 ? Math.min(1, bytesWritten / total) : 0;
              });
            },
          });
          const file = await task.downloadAsync();
          task = null;
          if (!file) return; // paused/cancelled
          apkFile = file;
          set((s) => {
            s.phase = 'downloaded';
            s.progress = 1;
          });
        } catch {
          task = null;
          if (get().phase !== 'downloading') return; // cancelled by the user
          set((s) => {
            s.phase = 'error';
            s.error = 'The download didn’t finish. Check your connection and try again.';
          });
        }
      },

      cancelDownload: () => {
        const t = task;
        task = null;
        set((s) => {
          s.phase = 'available';
          s.progress = 0;
        });
        t?.cancel();
      },

      install: async () => {
        const release = get().release;
        const file = apkFile ?? (release ? new File(Paths.cache, `quacky-${release.version}.apk`) : null);
        if (!file?.exists) {
          set((s) => {
            s.phase = 'available';
          });
          return;
        }
        set((s) => {
          s.phase = 'installing';
          s.error = null;
        });
        try {
          const result = await startActivityAsync('android.intent.action.VIEW', {
            data: file.contentUri,
            type: APK_MIME,
            flags: FLAG_GRANT_READ_URI_PERMISSION,
          });
          // If the install goes ahead, Android replaces the app and this never returns.
          set((s) => {
            s.phase = 'downloaded';
            s.error =
              result.resultCode === ResultCode.Canceled
                ? 'The update wasn’t installed. Tap Install to try again. If Android blocked it, allow Quacky to install apps first.'
                : null;
          });
        } catch {
          set((s) => {
            s.phase = 'downloaded';
            s.error = 'Android couldn’t open the installer. Allow Quacky to install apps, then try again.';
          });
        }
      },

      openInstallSettings: async () => {
        await startActivityAsync(ActivityAction.MANAGE_UNKNOWN_APP_SOURCES, {
          data: `package:${Application.applicationId}`,
        }).catch(() => startActivityAsync(ActivityAction.MANAGE_UNKNOWN_APP_SOURCES));
      },

      markInstallHelpSeen: () =>
        set((s) => {
          s.installHelpSeen = true;
        }),

      closeSheet: () =>
        set((s) => {
          s.sheetOpen = false;
          if (s.phase === 'error' || s.phase === 'upToDate') s.phase = s.release ? 'available' : 'idle';
        }),
    })),
    {
      name: storageKey('updates'),
      storage: asyncJSONStorage,
      partialize: ({ lastCheckedAt, installHelpSeen }) => ({ lastCheckedAt, installHelpSeen }),
    },
  ),
);
