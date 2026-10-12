import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { type SessionUser } from "@/lib/auth";

export interface AuthState {
  user: SessionUser | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isBusiness: boolean;
  setUser: (user: SessionUser | null) => void;
  updateUser: (partial: Partial<SessionUser>) => void;
  clearUser: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isAdmin: false,
      isBusiness: false,
      setUser: (user) =>
        set({
          user,
          isAuthenticated: Boolean(user),
          isAdmin: user?.role === "admin",
          isBusiness: user?.role === "business" || user?.role === "user",
        }),
      updateUser: (partial) =>
        set((state) => {
          if (!state.user) return state;
          const updated = { ...state.user, ...partial };
          return {
            user: updated,
            isAuthenticated: true,
            isAdmin: updated.role === "admin",
            isBusiness: updated.role === "business" || updated.role === "user",
          };
        }),
      clearUser: () =>
        set({
          user: null,
          isAuthenticated: false,
          isAdmin: false,
          isBusiness: false,
        }),
    }),
    {
      name: "whatsapp_portal_auth_state",
      storage: createJSONStorage(() =>
        typeof window !== "undefined"
          ? sessionStorage
          : {
              getItem: () => null,
              setItem: () => {},
              removeItem: () => {},
            }
      ),
    }
  )
);

/**
 * Clean up all client-side auth data, session storage, and cached states.
 * Called when browser session expires or user logs out.
 */
export function cleanupSessionData(): void {
  try {
    useAuthStore.getState().clearUser();
  } catch {}

  if (typeof window !== "undefined") {
    try {
      sessionStorage.clear();
      localStorage.removeItem("whatsapp_portal_auth_state");
      localStorage.removeItem("whatsapp_portal_last_activity");
      localStorage.removeItem("whatsapp_portal_session_event");

      // Expire client-accessible session cookie
      document.cookie =
        "session_active=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; SameSite=Lax";
    } catch {}
  }
}

// Backward-compatible export & alias
export const useAdminStore = useAuthStore;
export type AdminState = AuthState;

