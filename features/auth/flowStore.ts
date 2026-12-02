import { create } from 'zustand';

import type { VerifiedAccount } from './actions';

/** In-memory state for one sign-in attempt (not persisted). */
interface AuthFlowState {
  account: VerifiedAccount | null;
  setAccount: (a: VerifiedAccount | null) => void;
}

export const useAuthFlow = create<AuthFlowState>()((set) => ({
  account: null,
  setAccount: (account) => set({ account }),
}));
