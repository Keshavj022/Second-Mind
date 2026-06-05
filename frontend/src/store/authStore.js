import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

/**
 * Local-first account store.
 *
 * The backend is single-user and has no auth, so the account layer is entirely client-side:
 * accounts (name, email, salt, password hash) and the active session live in localStorage.
 * Crypto lives in `@/lib/auth`; this store only persists the results and tracks who is
 * signed in. `hydrated` flips true once persisted state has rehydrated — gates read it so
 * we never redirect to /login on the very first paint before localStorage is known.
 */
export const useAuthStore = create(
  persist(
    (set, get) => ({
      hydrated: false,
      accounts: {}, // emailKey -> { name, email, salt, hash, createdAt, lastSeenAt }
      currentEmail: null, // null = signed out

      /** Look up a stored account by email (case-insensitive). */
      getAccount: (emailKey) => get().accounts[emailKey] ?? null,

      /** Create an account and immediately sign in. Caller pre-hashes the password. */
      registerAccount: ({ name, email, emailKey, salt, hash }) => {
        const accounts = get().accounts;
        if (accounts[emailKey]) {
          return { ok: false, error: "An account with this email already exists. Try signing in." };
        }
        const now = new Date().toISOString();
        set({
          accounts: {
            ...accounts,
            [emailKey]: { name, email, salt, hash, createdAt: now, lastSeenAt: now },
          },
          currentEmail: emailKey,
        });
        return { ok: true };
      },

      /** Mark an account as the active session (after the caller verifies the hash). */
      signIn: (emailKey) => {
        const accounts = get().accounts;
        const acct = accounts[emailKey];
        if (!acct) return;
        set({
          currentEmail: emailKey,
          accounts: { ...accounts, [emailKey]: { ...acct, lastSeenAt: new Date().toISOString() } },
        });
      },

      signOut: () => set({ currentEmail: null }),

      /** The currently signed-in account, or null. */
      currentAccount: () => {
        const { currentEmail, accounts } = get();
        return currentEmail ? (accounts[currentEmail] ?? null) : null;
      },
    }),
    {
      name: "second-mind-auth.v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ accounts: s.accounts, currentEmail: s.currentEmail }),
      onRehydrateStorage: () => (state) => {
        // Runs after persisted state is merged in; flip the gate-ready flag.
        if (state) state.hydrated = true;
        useAuthStore.setState({ hydrated: true });
      },
    },
  ),
);

/** Convenience selector hook — the live signed-in account object (or null). */
export function useCurrentAccount() {
  return useAuthStore((s) => (s.currentEmail ? (s.accounts[s.currentEmail] ?? null) : null));
}
