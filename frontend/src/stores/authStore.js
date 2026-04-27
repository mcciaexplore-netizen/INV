import { create } from 'zustand'

export const useAuthStore = create((set, get) => ({
  accessToken: null,
  user: null,
  isBootstrapping: true,

  setAccessToken: (token) => set({ accessToken: token }),

  setUser: (user) => set({ user }),

  login: (accessToken, user) => set({ accessToken, user }),

  logout: () => {
    set({ accessToken: null, user: null })
  },

  setBootstrapping: (value) => set({ isBootstrapping: value }),

  isAuthenticated: () => !!get().accessToken,

  role: () => get().user?.role ?? null,
}))
