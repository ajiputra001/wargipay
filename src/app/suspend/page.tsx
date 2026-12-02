import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { BrandLogo } from "@/components/brand-logo";
import { SuspendActions } from "@/components/auth/suspend-actions";
import { AlertTriangle, ShieldCheck } from "lucide-react";

export const metadata: Metadata = { title: "Akun Diblokir" };

export default async function SuspendPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: { name: true, status: true, suspendedReason: true },
  });
  if (!user) redirect("/login");
  if (user.status !== "SUSPENDED") redirect("/dashboard");

  return (
    <div className="flex min-h-screen flex-col bg-mesh-light">
      <header className="flex items-center justify-between px-5 py-5">
        <BrandLogo href="/" />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-md rounded-2xl border border-rose-100 bg-white p-6 text-center shadow-card">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
            <AlertTriangle className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-[18px] font-extrabold text-slate-900">Akun diblokir sementara</h1>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">
            Hai {user.name.split(" ")[0]}, akses login dan transaksi akun Anda dinonaktifkan oleh admin.
          </p>
          {user.suspendedReason ? (
            <div className="mt-4 rounded-xl bg-rose-50 px-3.5 py-3 text-left">
              <p className="text-[9px] font-bold uppercase tracking-wider text-rose-400">Alasan</p>
              <p className="mt-1 text-[11px] leading-relaxed text-rose-700">{user.suspendedReason}</p>
            </div>
          ) : null}
          <div className="mt-4 rounded-xl bg-slate-50 px-3.5 py-3 text-left text-[10px] leading-relaxed text-slate-500">
            Jika Anda merasa ini keliru, hubungi CS Wargipay dengan menyertakan nomor WhatsApp akun
            Anda. Permintaan akan ditinjau oleh tim admin.
          </div>
          <SuspendActions />
          <p className="mt-5 flex items-center justify-center gap-1 text-[9px] text-slate-400">
            <ShieldCheck className="h-3 w-3" /> Keamanan akun adalah prioritas kami.
          </p>
        </div>
      </main>
    </div>
  );
}
