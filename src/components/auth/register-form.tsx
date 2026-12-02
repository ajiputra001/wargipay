"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  AtSign,
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  Phone,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, getErrorMessage } from "@/lib/client-api";
import { cn, isValidPhone } from "@/lib/utils";
import type { SessionUserDTO } from "@/types/api";

export function RegisterForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    password: "",
    pin: "",
    confirmPin: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [terms, setTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const passwordChecks = [
    { label: "Min. 8 karakter", done: form.password.length >= 8 },
    { label: "Huruf & angka", done: /[A-Za-z]/.test(form.password) && /\d/.test(form.password) },
    { label: "Huruf besar", done: /[A-Z]/.test(form.password) },
  ];
  const passwordScore = passwordChecks.filter((item) => item.done).length;

  function update(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!form.name.trim() || form.name.trim().length < 2) {
      setError("Nama minimal 2 karakter.");
      return;
    }
    if (!isValidPhone(form.phone)) {
      setError("Nomor WhatsApp tidak valid. Contoh: 081234567890.");
      return;
    }
    if (form.password.length < 8) {
      setError("Password minimal 8 karakter.");
      return;
    }
    if (!/^\d{6}$/.test(form.pin)) {
      setError("PIN harus 6 digit angka.");
      return;
    }
    if (form.pin !== form.confirmPin) {
      setError("Konfirmasi PIN tidak sama.");
      return;
    }
    if (!terms) {
      setError("Anda harus menyetujui syarat & ketentuan.");
      return;
    }

    setLoading(true);
    try {
      const user = await api.post<SessionUserDTO>("/api/auth/register", {
        name: form.name,
        phone: form.phone,
        email: form.email || undefined,
        password: form.password,
        pin: form.pin,
        confirmPin: form.confirmPin,
        terms: true,
      });
      queryClient.clear();
      toast.success("Akun Wargipay berhasil dibuat 🎉", {
        description: `Selamat datang, ${user.name.split(" ")[0]}!`,
      });
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Daftar akun baru"
      title="Mulai bertransaksi lebih hemat"
      subtitle="Gratis, tanpa biaya bulanan. Buat PIN 6 digit untuk mengamankan setiap transaksi."
    >
      <div className="rounded-[14px] border border-white/60 bg-white p-5 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.45)]">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="name">Nama lengkap</Label>
              <Input
                id="name"
                autoComplete="name"
                placeholder="Nama sesuai identitas"
                value={form.name}
                onChange={(event) => update("name", event.target.value)}
                leadingIcon={<UserRound className="h-4 w-4" />}
                className="h-12"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone">Nomor WhatsApp</Label>
              <Input
                id="phone"
                inputMode="tel"
                autoComplete="tel"
                placeholder="081234567890"
                value={form.phone}
                onChange={(event) => update("phone", event.target.value.replace(/[^\d+\s-]/g, ""))}
                leadingIcon={<Phone className="h-4 w-4" />}
                className="h-12"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">
                Email <span className="font-normal text-slate-400">(opsional)</span>
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="nama@email.com"
                value={form.email}
                onChange={(event) => update("email", event.target.value)}
                leadingIcon={<AtSign className="h-4 w-4" />}
                className="h-12"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Minimal 8 karakter"
                  value={form.password}
                  onChange={(event) => update("password", event.target.value)}
                  leadingIcon={<LockKeyhole className="h-4 w-4" />}
                  trailingIcon={
                    <button
                      type="button"
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                  className="h-12"
                />
              </div>
              {form.password ? (
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex gap-1">
                    {[1, 2, 3].map((level) => (
                      <span
                        key={level}
                        className={cn(
                          "h-1 flex-1 rounded-full transition",
                          passwordScore >= level
                            ? passwordScore === 3
                              ? "bg-emerald-500"
                              : "bg-amber-400"
                            : "bg-slate-200"
                        )}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    {passwordChecks.map((check) => (
                      <span
                        key={check.label}
                        className={cn(
                          "flex items-center gap-1 text-[8.5px]",
                          check.done ? "text-emerald-600" : "text-slate-400"
                        )}
                      >
                        <Check className="h-2.5 w-2.5" /> {check.label}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="pin">PIN transaksi</Label>
                <Input
                  id="pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6 digit"
                  value={form.pin}
                  onChange={(event) => update("pin", event.target.value.replace(/\D/g, ""))}
                  className="h-12 text-center text-[16px] font-bold tracking-[0.3em]"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirmPin">Ulangi PIN</Label>
                <Input
                  id="confirmPin"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6 digit"
                  value={form.confirmPin}
                  onChange={(event) => update("confirmPin", event.target.value.replace(/\D/g, ""))}
                  className="h-12 text-center text-[16px] font-bold tracking-[0.3em]"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-blue-50/70 px-3 py-2.5 text-[9.5px] leading-relaxed text-blue-700">
            <Sparkles className="mr-1 inline h-3 w-3" />
            PIN disimpan dalam bentuk hash dan wajib dimasukkan setiap pembelian. Salah 3x akan
            diblokir sementara.
          </div>

          <label className="flex cursor-pointer items-start gap-2 text-[10.5px] leading-relaxed text-slate-500">
            <input
              type="checkbox"
              checked={terms}
              onChange={(event) => setTerms(event.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>
              Saya menyetujui{" "}
              <span className="font-semibold text-blue-600">Syarat & Ketentuan</span> serta{" "}
              <span className="font-semibold text-blue-600">Kebijakan Privasi</span> Wargipay.
            </span>
          </label>

          {error ? (
            <div className="flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2.5 text-[11px] font-medium text-rose-700">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {error}
            </div>
          ) : null}

          <Button type="submit" variant="brand" className="h-12 w-full" loading={loading}>
            {loading ? "Membuat akun…" : "Daftar Sekarang"}
            {!loading ? <ArrowRight className="h-4 w-4" /> : null}
          </Button>
        </form>

        <p className="mt-4 text-center text-[11px] text-slate-500">
          Sudah punya akun?{" "}
          <Link href="/login" className="font-bold text-blue-600 hover:underline">
            Masuk
          </Link>
        </p>
      </div>

      <div className="mt-4 flex items-center justify-center gap-1.5 rounded-xl bg-slate-100/80 px-3 py-2.5 text-[9.5px] text-slate-500">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
        Data Anda aman. Wargipay tidak pernah meminta PIN via chat.
      </div>
    </AuthShell>
  );
}
