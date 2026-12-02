import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { serializeSessionUser } from "@/lib/serializers";
import { AkunView } from "@/components/member/akun-view";

export const metadata: Metadata = { title: "Akun Saya" };

export default async function AkunPage() {
  const user = await requireUser("/akun");
  return (
    <AkunView
      initialUser={serializeSessionUser(user)}
      pinLockedUntil={user.pinLockedUntil?.toISOString() ?? null}
    />
  );
}
