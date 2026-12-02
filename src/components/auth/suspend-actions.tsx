"use client";

import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LogOut, MessageCircle } from "lucide-react";
import { api } from "@/lib/client-api";
import { whatsappUrl } from "@/lib/constants";
import { Button } from "@/components/ui/button";

export function SuspendActions() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const logout = useMutation({
    mutationFn: () => api.post("/api/auth/logout"),
    onSuccess: () => {
      queryClient.clear();
      router.push("/login");
      router.refresh();
    },
  });

  return (
    <div className="mt-5 grid grid-cols-2 gap-2">
      {whatsappUrl() ? (
        <Button asChild variant="brand" className="h-11">
          <a href={whatsappUrl() as string} target="_blank" rel="noreferrer">
            <MessageCircle className="h-4 w-4" /> Hubungi CS
          </a>
        </Button>
      ) : null}
      <Button
        variant={whatsappUrl() ? "outline" : "brand"}
        className="h-11"
        loading={logout.isPending}
        onClick={() => logout.mutate()}
      >
        <LogOut className="h-4 w-4" /> Keluar
      </Button>
    </div>
  );
}
