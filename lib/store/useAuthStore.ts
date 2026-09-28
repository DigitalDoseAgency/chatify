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
          ? localStorage
          : {
              getItem: () => null,
              setItem: () => {},
              removeItem: () => {},
            }
      ),
    }
  )
);

// Backward-compatible export & alias
export const useAdminStore = useAuthStore;
export type AdminState = AuthState;
