"use client";

import { create } from "zustand";

type UIState = {
  balanceHidden: boolean;
  toggleBalance: () => void;
  setBalanceHidden: (hidden: boolean) => void;
  adminSidebarCollapsed: boolean;
  toggleAdminSidebar: () => void;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (open: boolean) => void;
};

export const useUIStore = create<UIState>((set) => ({
  balanceHidden: false,
  toggleBalance: () => set((state) => ({ balanceHidden: !state.balanceHidden })),
  setBalanceHidden: (hidden) => set({ balanceHidden: hidden }),
  adminSidebarCollapsed: false,
  toggleAdminSidebar: () => set((state) => ({ adminSidebarCollapsed: !state.adminSidebarCollapsed })),
  mobileSidebarOpen: false,
  setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),
}));
