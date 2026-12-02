import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { MutationView } from "@/components/member/mutation-view";

export const metadata: Metadata = { title: "Mutasi Saldo" };

export default async function MutationPage() {
  await requireUser("/mutasi");
  return <MutationView />;
}
