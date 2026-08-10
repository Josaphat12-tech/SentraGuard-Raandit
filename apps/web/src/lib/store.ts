import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User } from "./api";
import { api } from "./api";

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  fetchUser: () => Promise<void>;
  hasPermission: (code: string) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,

      login: async (email, password) => {
        set({ isLoading: true });
        try {
          const tokens = await api.login(email.trim(), password);
          localStorage.setItem("access_token", tokens.access_token);
          localStorage.setItem("refresh_token", tokens.refresh_token);
          const user = await api.getMe();
          set({ user, isAuthenticated: true, isLoading: false });
        } catch (err) {
          set({ isLoading: false });
          const message = err instanceof Error ? err.message : "Invalid credentials";
          throw new Error(message);
        }
      },

      logout: () => {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        set({ user: null, isAuthenticated: false });
      },

      fetchUser: async () => {
        const token = localStorage.getItem("access_token");
        if (!token) return;
        try {
          const user = await api.getMe();
          set({ user, isAuthenticated: true });
        } catch {
          get().logout();
        }
      },

      hasPermission: (code) => {
        const { user } = get();
        return user?.permissions.includes(code) ?? false;
      },
    }),
    { name: "sentraguard-auth", partialize: (s) => ({ isAuthenticated: s.isAuthenticated, user: s.user }) }
  )
);
