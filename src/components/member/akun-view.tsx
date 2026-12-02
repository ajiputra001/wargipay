"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  WalletCards,
  CircleHelp,
  Clock3,
  Copy,
  Crown,
  FileText,
  KeyRound,
  LockKeyhole,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  UserRound,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import type { SessionUserDTO } from "@/types/api";
import { api, getErrorMessage } from "@/lib/client-api";
import { useSession, useWallet } from "@/hooks/use-session";
import { RoleBadge, AccountStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { APP_VERSION, whatsappUrl } from "@/lib/constants";
import { copyToClipboard, formatDate, formatIDR, initials, maskEmail, maskPhone } from "@/lib/utils";
import { AlertTriangle } from "lucide-react";

type DialogKind = "profile" | "pin" | "password" | "terms" | "privacy" | "logout" | null;

export function AkunView({
  initialUser,
  pinLockedUntil: initialLockedUntil,
}: {
  initialUser: SessionUserDTO;
  pinLockedUntil: string | null;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const session = useSession();
  const wallet = useWallet();
  const user = session.data ?? initialUser;
  const pinLockedUntil = session.data?.pinLockedUntil ?? initialLockedUntil;
  const pinLocked = pinLockedUntil ? new Date(pinLockedUntil).getTime() > Date.now() : false;
  const [dialog, setDialog] = useState<DialogKind>(null);

  const [profile, setProfile] = useState({
    name: user.name,
    phone: user.phone,
    email: user.email ?? "",
  });
  const [pinForm, setPinForm] = useState({
    password: "",
    currentPin: "",
    newPin: "",
    confirmPin: "",
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [formError, setFormError] = useState<string | null>(null);

  const balance = wallet.data?.balance ?? user.wallet?.balance ?? 0;

  const profileMutation = useMutation({
    mutationFn: () =>
      api.patch<SessionUserDTO>("/api/account/profile", {
        name: profile.name,
        phone: profile.phone,
        email: profile.email || undefined,
      }),
    onSuccess: () => {
      toast.success("Profil berhasil diperbarui.");
      queryClient.invalidateQueries({ queryKey: ["session"] });
      setDialog(null);
    },
    onError: (error) => setFormError(getErrorMessage(error)),
  });

  const pinMutation = useMutation({
    mutationFn: () =>
      api.post<{ message: string }>("/api/account/pin", {
        password: pinForm.password,
        currentPin: pinForm.currentPin || undefined,
        newPin: pinForm.newPin,
        confirmPin: pinForm.confirmPin,
      }),
    onSuccess: (data) => {
      toast.success(data.message);
      queryClient.invalidateQueries({ queryKey: ["session"] });
      setPinForm({ password: "", currentPin: "", newPin: "", confirmPin: "" });
      setDialog(null);
    },
    onError: (error) => setFormError(getErrorMessage(error)),
  });

  const passwordMutation = useMutation({
    mutationFn: () =>
      api.post<{ message: string }>("/api/account/password", {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
        confirmPassword: passwordForm.confirmPassword,
      }),
    onSuccess: (data) => {
      toast.success(data.message);
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setDialog(null);
    },
    onError: (error) => setFormError(getErrorMessage(error)),
  });

  const logoutMutation = useMutation({
    mutationFn: () => api.post("/api/auth/logout"),
    onSuccess: () => {
      queryClient.clear();
      router.push("/login");
      router.refresh();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  function openDialog(kind: DialogKind) {
    setFormError(null);
    if (kind === "profile") {
      setProfile({ name: user.name, phone: user.phone, email: user.email ?? "" });
    }
    setDialog(kind);
  }

  function copyPhone() {
    void copyToClipboard(user.phone).then(() => toast.success("Nomor WhatsApp disalin."));
  }

  return (
    <div className="min-h-screen bg-app-bg">
      <div className="apk-gradient relative overflow-hidden rounded-b-[32px] pb-16 pt-4 text-white">
        <div className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -left-10 bottom-0 h-32 w-32 rounded-full bg-cyan-300/10 blur-2xl" />
        <div className="relative flex items-center justify-between px-4">
          <Link
            href="/dashboard"
            aria-label="Kembali"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 transition active:scale-95"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <p className="text-[14px] font-bold tracking-wide">Akun</p>
          <button
            type="button"
            onClick={() => openDialog("profile")}
            className="rounded-full bg-white/10 px-3 py-1 text-[10px] font-semibold transition active:scale-95"
          >
            Edit
          </button>
        </div>

        <div className="relative mt-4 flex flex-col items-center">
          <div className="rounded-full bg-white/20 p-1.5 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.45)]">
            <div className="flex h-[86px] w-[86px] items-center justify-center rounded-full bg-white text-[28px] font-extrabold text-app-dark">
              {initials(user.name)}
            </div>
          </div>
          <p className="mt-2 max-w-[82%] truncate text-[18px] font-extrabold">{user.name}</p>
          <div className="mt-1 flex items-center gap-1.5">
            <RoleBadge role={user.role} />
            <span className="text-[9.5px] text-white/75">
              Sejak {formatDate(user.createdAt, { short: true, withTime: false })}
            </span>
          </div>
        </div>
      </div>

      <main className="relative z-10 -mt-9 space-y-4 px-4 pb-6">
        <section className="apk-surface flex items-center divide-x divide-slate-100 px-2 py-3">
          <div className="flex flex-1 flex-col items-center gap-0.5 px-1">
            <span className="text-[8.5px] font-semibold uppercase tracking-[0.1em] text-slate-400">
              Saldo
            </span>
            <span className="tabular text-[12.5px] font-extrabold text-app-dark">
              {formatIDR(balance)}
            </span>
          </div>
          <div className="flex flex-1 flex-col items-center gap-0.5 px-1">
            <span className="text-[8.5px] font-semibold uppercase tracking-[0.1em] text-slate-400">
              Level
            </span>
            <span className="text-[12px] font-extrabold text-app-ink">{user.role}</span>
          </div>
          <div className="flex flex-1 flex-col items-center gap-0.5 px-1">
            <span className="text-[8.5px] font-semibold uppercase tracking-[0.1em] text-slate-400">
              Status
            </span>
            <AccountStatusBadge status={user.status} />
          </div>
        </section>

        <section className="apk-surface flex items-center gap-2.5 p-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[9px] bg-[#e7f1fb] text-app-primary">
            <Phone className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-bold text-app-ink">{user.phone}</p>
            <p className="truncate text-[10px] text-slate-500">
              {user.email ?? "Email belum diatur"}
            </p>
          </div>
          <button
            type="button"
            onClick={copyPhone}
            className="flex h-8 shrink-0 items-center gap-1 rounded-[8px] border border-slate-200 px-2.5 text-[10px] font-semibold text-slate-600 transition active:scale-95"
          >
            <Copy className="h-3 w-3" /> Salin
          </button>
          <Link
            href="/deposit"
            className="flex h-8 shrink-0 items-center gap-1 rounded-[8px] bg-app-primary px-2.5 text-[10px] font-bold text-white transition active:scale-95"
          >
            <Wallet className="h-3 w-3" /> Top Up
          </Link>
        </section>

        {pinLocked ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 p-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            <div>
              <p className="text-[11px] font-bold text-rose-800">PIN transaksi diblokir sementara</p>
              <p className="mt-0.5 text-[9.5px] leading-relaxed text-rose-600">
                Aktif kembali setelah {formatDate(pinLockedUntil)}. Anda dapat mengganti PIN dengan
                password akun atau meminta reset ke admin.
              </p>
            </div>
          </div>
        ) : null}

        <section className="apk-surface overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3">
            <h2 className="flex items-center gap-1.5 text-[12px] font-extrabold text-slate-900">
              <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
              Keamanan Akun
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            <MenuItem
              icon={UserRound}
              iconBg="bg-blue-50 text-blue-600"
              title="Ubah Profil"
              subtitle="Nama, nomor WhatsApp, dan email"
              onClick={() => openDialog("profile")}
            />
            <MenuItem
              icon={LockKeyhole}
              iconBg="bg-amber-50 text-amber-600"
              title="PIN Transaksi"
              subtitle={
                pinLocked
                  ? "Diblokir sementara"
                  : user.pinSet
                    ? "PIN aktif · 6 digit"
                    : "Belum dibuat · wajib untuk transaksi"
              }
              badge={user.pinSet ? "Aktif" : "Belum"}
              badgeColor={user.pinSet ? "text-emerald-600 bg-emerald-50" : "text-amber-600 bg-amber-50"}
              onClick={() => openDialog("pin")}
            />
            <MenuItem
              icon={KeyRound}
              iconBg="bg-violet-50 text-violet-600"
              title="Ubah Password"
              subtitle="Gunakan password kuat & unik"
              onClick={() => openDialog("password")}
            />
            <MenuItem
              icon={Clock3}
              iconBg="bg-slate-100 text-slate-600"
              title="Login Terakhir"
              subtitle={formatDate(user.lastLoginAt)}
              onClick={() => toast.info(`Login terakhir: ${formatDate(user.lastLoginAt)}`)}
            />
          </div>
        </section>

        <section className="apk-surface overflow-hidden">
          <div className="divide-y divide-slate-100">
            <MenuItem
              icon={BookOpen}
              iconBg="bg-sky-50 text-sky-600"
              title="Mutasi Saldo"
              subtitle="Buku besar deposit, pembelian & refund"
              href="/mutasi"
            />
            <MenuItem
              icon={WalletCards}
              iconBg="bg-emerald-50 text-emerald-600"
              title="Riwayat Deposit"
              subtitle="Status deposit dan riwayat pembayaran"
              href="/deposit"
            />
          </div>
        </section>

        <section className="relative overflow-hidden rounded-2xl border border-amber-200/70 bg-gradient-to-br from-amber-50 to-white p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-amber-900">
              <Crown className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="text-[12px] font-extrabold text-slate-900">Level akun: {user.role}</p>
                <Sparkles className="h-3 w-3 text-amber-500" />
              </div>
              <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">
                {user.role === "VIP"
                  ? "Anda menikmati harga VIP paling murah. Terima kasih telah menjadi pelanggan setia."
                  : user.role === "AGEN"
                    ? "Harga agen aktif. Upgrade ke VIP untuk margin lebih besar."
                    : "Upgrade ke Agen/VIP untuk mendapatkan harga modal lebih murah."}
              </p>
              {user.role !== "VIP" ? (
                whatsappUrl(
                  `Halo admin Wargipay, saya ingin upgrade level akun (${user.phone}).`
                ) ? (
                  <a
                    href={
                      whatsappUrl(
                        `Halo admin Wargipay, saya ingin upgrade level akun (${user.phone}).`
                      ) as string
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-[10.5px] font-bold text-blue-600"
                  >
                    Ajukan upgrade <ArrowRight className="h-3 w-3" />
                  </a>
                ) : (
                  <p className="mt-2 text-[9.5px] text-slate-500">
                    Hubungi administrator Wargipay untuk upgrade level.
                  </p>
                )
              ) : (
                <p className="mt-2 flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                  <BadgeCheck className="h-3 w-3" /> Level tertinggi
                </p>
              )}
            </div>
          </div>
        </section>

        {(user.role === "ADMIN" || user.role === "SUPERADMIN") && (
          <Link
            href="/admin"
            className="flex items-center gap-3 rounded-2xl bg-slate-900 p-4 text-white shadow-lg"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10">
              <ShieldCheck className="h-4 w-4 text-sky-300" />
            </span>
            <div className="flex-1">
              <p className="text-[12px] font-extrabold">Buka Admin Panel</p>
              <p className="text-[9.5px] text-slate-400">Kelola user, produk, deposit & transaksi</p>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-500" />
          </Link>
        )}

        <section className="apk-surface overflow-hidden">
          <div className="divide-y divide-slate-100">
            <MenuItem
              icon={BookOpen}
              iconBg="bg-sky-50 text-sky-600"
              title="Syarat & Ketentuan"
              subtitle="Aturan penggunaan layanan Wargipay"
              onClick={() => openDialog("terms")}
            />
            <MenuItem
              icon={FileText}
              iconBg="bg-emerald-50 text-emerald-600"
              title="Kebijakan Privasi"
              subtitle="Cara kami melindungi data Anda"
              onClick={() => openDialog("privacy")}
            />
            {whatsappUrl() ? (
              <MenuItem
                icon={CircleHelp}
                iconBg="bg-violet-50 text-violet-600"
                title="Pusat Bantuan"
                subtitle="Chat CS Wargipay via WhatsApp"
                href={whatsappUrl() as string}
              />
            ) : null}
          </div>
        </section>

        <Button
          variant="outline"
          className="h-11 w-full border-rose-200 text-rose-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
          onClick={() => openDialog("logout")}
        >
          <LogOut className="h-4 w-4" />
          Keluar dari Akun
        </Button>

        <p className="pb-2 text-center text-[9px] text-slate-400">
          Wargipay v{APP_VERSION} · Dibuat untuk negeri
        </p>
      </main>

      <Dialog
        open={dialog === "profile"}
        onOpenChange={(open) => !open && setDialog(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ubah Profil</DialogTitle>
            <DialogDescription>Perubahan nomor WhatsApp akan dipakai untuk login.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setFormError(null);
              profileMutation.mutate();
            }}
            className="space-y-3"
          >
            <div className="space-y-1.5">
              <Label>Nama lengkap</Label>
              <Input
                value={profile.name}
                onChange={(event) => setProfile({ ...profile, name: event.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Nomor WhatsApp</Label>
              <Input
                inputMode="tel"
                value={profile.phone}
                onChange={(event) => setProfile({ ...profile, phone: event.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Email (opsional)</Label>
              <Input
                type="email"
                value={profile.email}
                onChange={(event) => setProfile({ ...profile, email: event.target.value })}
              />
            </div>
            {formError ? <FormError message={formError} /> : null}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setDialog(null)}>
                Batal
              </Button>
              <Button type="submit" variant="brand" loading={profileMutation.isPending}>
                Simpan Perubahan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "pin"} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{user.pinSet ? "Ubah PIN Transaksi" : "Buat PIN Transaksi"}</DialogTitle>
            <DialogDescription>
              PIN 6 digit digunakan untuk setiap pembelian dan pembayaran tagihan.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setFormError(null);
              if (pinForm.newPin !== pinForm.confirmPin) {
                setFormError("Konfirmasi PIN tidak sama.");
                return;
              }
              pinMutation.mutate();
            }}
            className="space-y-3"
          >
            <div className="space-y-1.5">
              <Label>Password akun</Label>
              <Input
                type="password"
                value={pinForm.password}
                onChange={(event) => setPinForm({ ...pinForm, password: event.target.value })}
                placeholder="Untuk verifikasi keamanan"
              />
            </div>
            {user.pinSet ? (
              <div className="space-y-1.5">
                <Label>PIN lama</Label>
                <Input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinForm.currentPin}
                  onChange={(event) =>
                    setPinForm({ ...pinForm, currentPin: event.target.value.replace(/\D/g, "") })
                  }
                  placeholder="6 digit PIN saat ini"
                />
              </div>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label>PIN baru</Label>
                <Input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinForm.newPin}
                  onChange={(event) =>
                    setPinForm({ ...pinForm, newPin: event.target.value.replace(/\D/g, "") })
                  }
                  placeholder="6 digit"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Konfirmasi PIN</Label>
                <Input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinForm.confirmPin}
                  onChange={(event) =>
                    setPinForm({ ...pinForm, confirmPin: event.target.value.replace(/\D/g, "") })
                  }
                  placeholder="Ulangi PIN"
                />
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[10px] leading-relaxed text-amber-800">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Jangan gunakan tanggal lahir atau angka berurutan. Jangan bagikan PIN ke siapa pun.
            </div>
            {formError ? <FormError message={formError} /> : null}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setDialog(null)}>
                Batal
              </Button>
              <Button type="submit" variant="brand" loading={pinMutation.isPending}>
                {user.pinSet ? "Ubah PIN" : "Buat PIN"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "password"} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ubah Password</DialogTitle>
            <DialogDescription>
              Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setFormError(null);
              if (passwordForm.newPassword !== passwordForm.confirmPassword) {
                setFormError("Konfirmasi password tidak sama.");
                return;
              }
              passwordMutation.mutate();
            }}
            className="space-y-3"
          >
            <div className="space-y-1.5">
              <Label>Password saat ini</Label>
              <Input
                type="password"
                value={passwordForm.currentPassword}
                onChange={(event) =>
                  setPasswordForm({ ...passwordForm, currentPassword: event.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Password baru</Label>
              <Input
                type="password"
                value={passwordForm.newPassword}
                onChange={(event) =>
                  setPasswordForm({ ...passwordForm, newPassword: event.target.value })
                }
                placeholder="Minimal 8 karakter"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Konfirmasi password baru</Label>
              <Input
                type="password"
                value={passwordForm.confirmPassword}
                onChange={(event) =>
                  setPasswordForm({ ...passwordForm, confirmPassword: event.target.value })
                }
              />
            </div>
            {formError ? <FormError message={formError} /> : null}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setDialog(null)}>
                Batal
              </Button>
              <Button type="submit" variant="brand" loading={passwordMutation.isPending}>
                Simpan Password
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "terms" || dialog === "privacy"} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{dialog === "terms" ? "Syarat & Ketentuan" : "Kebijakan Privasi"}</DialogTitle>
            <DialogDescription>
              Terakhir diperbarui: {formatDate(new Date(), { withTime: false })}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-[11px] leading-relaxed text-slate-600">
            {dialog === "terms" ? (
              <>
                <p>
                  Dengan menggunakan Wargipay, Anda menyetujui bahwa seluruh transaksi yang dilakukan
                  bersifat final setelah produk terkirim. Pastikan nomor tujuan, ID pelanggan, dan
                  nominal diperiksa sebelum konfirmasi PIN.
                </p>
                <p>
                  Kesalahan input nomor tujuan bukan tanggung jawab Wargipay. Transaksi yang gagal di
                  provider akan dikembalikan otomatis ke saldo Wargipay.
                </p>
                <p>
                  Penyalahgunaan akun, chargeback, atau aktivitas penipuan dapat menyebabkan akun
                  diblokir permanen tanpa pemberitahuan.
                </p>
                <p>
                  Harga produk dapat berubah sewaktu-waktu mengikuti harga provider. Saldo Wargipay
                  tidak dapat dipindahkan ke pengguna lain tanpa fitur resmi.
                </p>
              </>
            ) : (
              <>
                <p>
                  Kami mengumpulkan data yang diperlukan untuk layanan: nama, nomor WhatsApp, email,
                  riwayat transaksi, dan data perangkat. Password serta PIN disimpan dalam bentuk hash
                  yang tidak dapat dibaca kembali.
                </p>
                <p>
                  Data pelanggan hanya digunakan untuk memproses transaksi, mencegah penipuan, dan
                  meningkatkan layanan. Kami tidak menjual data Anda kepada pihak ketiga.
                </p>
                <p>
                  Untuk permintaan penghapusan data, hubungi CS Wargipay. Data transaksi tertentu dapat
                  disimpan sesuai kewajiban hukum dan audit keuangan.
                </p>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="brand" onClick={() => setDialog(null)}>
              Mengerti
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "logout"} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Keluar dari Wargipay?</DialogTitle>
            <DialogDescription>
              Anda perlu masuk kembali dengan nomor WhatsApp/email dan password untuk bertransaksi.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialog(null)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              loading={logoutMutation.isPending}
              onClick={() => logoutMutation.mutate()}
            >
              <LogOut className="h-4 w-4" /> Keluar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MenuItem({
  icon: Icon,
  iconBg,
  title,
  subtitle,
  onClick,
  href,
  badge,
  badgeColor,
}: {
  icon: typeof UserRound;
  iconBg: string;
  title: string;
  subtitle: string;
  onClick?: () => void;
  href?: string;
  badge?: string;
  badgeColor?: string;
}) {
  const content = (
    <>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11.5px] font-bold text-slate-800">{title}</p>
        <p className="truncate text-[9.5px] text-slate-500">{subtitle}</p>
      </div>
      {badge ? (
        <span className={`rounded-full px-2 py-0.5 text-[8.5px] font-bold ${badgeColor ?? "bg-slate-100 text-slate-500"}`}>
          {badge}
        </span>
      ) : null}
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
    </>
  );
  if (href?.startsWith("/")) {
    return (
      <Link href={href} className="flex items-center gap-3 px-4 py-3 transition hover:bg-slate-50">
        {content}
      </Link>
    );
  }
  if (href) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-4 py-3 transition hover:bg-slate-50">
        {content}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50">
      {content}
    </button>
  );
}

function FormError({ message }: { message: string }) {
  return (
    <p className="rounded-xl bg-rose-50 px-3 py-2 text-[10.5px] font-medium text-rose-700">{message}</p>
  );
}
