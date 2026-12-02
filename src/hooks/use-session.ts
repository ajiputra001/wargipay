"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client-api";
import type { SessionUserDTO } from "@/types/api";

export type SessionDTO = SessionUserDTO & {
  pinAttempts?: number;
  pinLockedUntil?: string | null;
};

export function useSession() {
  return useQuery({
    queryKey: ["session"],
    queryFn: () => api.get<SessionDTO>("/api/auth/me"),
    staleTime: 30_000,
  });
}

export type WalletResponse = {
  balance: number;
  currency: string;
  mutations: import("@/types/api").WalletMutationDTO[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export function useWallet() {
  return useQuery({
    queryKey: ["wallet"],
    queryFn: () => api.get<WalletResponse>("/api/wallet?limit=8"),
    refetchInterval: 30_000,
  });
}
