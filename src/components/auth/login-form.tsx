"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  AtSign,
  Eye,
  EyeOff,
  LockKeyhole,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, getErrorMessage } from "@/lib/client-api";
import { whatsappUrl } from "@/lib/constants";
import type { SessionUserDTO } from "@/types/api";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const next = searchParams.get("next");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await api.post<SessionUserDTO>("/api/auth/login", {
        identifier,
        password,
      });
      queryClient.clear();
      await queryClient.invalidateQueries({ queryKey: ["session"] });
      toast.success(`Selamat datang kembali, ${user.name.split(" ")[0]}!`);
      const isAdmin = user.role === "ADMIN" || user.role === "SUPERADMIN";
      const target =
        next && next.startsWith("/") && !(next.startsWith("/admin") && !isAdmin)
          ? next
          : isAdmin
            ? "/admin"
            : "/dashboard";
      router.replace(target);
      router.refresh();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Masuk ke akun"
      title="Selamat datang kembali"
      subtitle="Masuk dengan nomor WhatsApp atau email untuk melanjutkan transaksi."
    >
      <div className="rounded-[14px] border border-white/60 bg-white p-5 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.45)]">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="identifier">Nomor WhatsApp / Email</Label>
            <Input
              id="identifier"
              autoComplete="username"
              placeholder="081234567890 atau email@domain.com"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              leadingIcon={
                identifier.includes("@") ? <AtSign className="h-4 w-4" /> : <Phone className="h-4 w-4" />
              }
              className="h-12"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              {whatsappUrl("Halo admin Wargipay, saya lupa password akun saya.") ? (
                <a
                  href={
                    whatsappUrl("Halo admin Wargipay, saya lupa password akun saya.") as string
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="text-[10px] font-semibold text-blue-600 hover:underline"
                >
                  Lupa password?
                </a>
              ) : null}
            </div>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Masukkan password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                leadingIcon={<LockKeyhole className="h-4 w-4" />}
                trailingIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    className="text-slate-400 transition hover:text-slate-600"
                    aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
                className="h-12"
              />
            </div>
          </div>

          {error ? (
            <div className="flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2.5 text-[11px] font-medium text-rose-700">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {error}
            </div>
          ) : null}

          <Button type="submit" variant="brand" className="h-12 w-full" loading={loading}>
            {loading ? "Memeriksa akun…" : "Masuk ke Wargipay"}
            {!loading ? <ArrowRight className="h-4 w-4" /> : null}
          </Button>
        </form>

        <p className="mt-5 text-center text-[11px] text-slate-500">
          Belum punya akun?{" "}
          <Link href="/register" className="font-bold text-blue-600 hover:underline">
            Daftar gratis
          </Link>
        </p>
      </div>

      <div className="mt-4 flex items-center justify-center gap-1.5 rounded-xl bg-slate-100/80 px-3 py-2.5 text-[9.5px] text-slate-500">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
        Akun diblokir?{" "}
        {whatsappUrl() ? (
          <a
            href={whatsappUrl() as string}
            target="_blank"
            rel="noreferrer"
            className="font-bold text-blue-600 hover:underline"
          >
            Hubungi admin
          </a>
        ) : (
          <span className="font-semibold text-slate-600">Hubungi administrator Wargipay.</span>
        )}
      </div>
    </AuthShell>
  );
}
