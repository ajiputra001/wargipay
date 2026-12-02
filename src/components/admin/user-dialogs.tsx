"use client";

import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  Copy,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  UserCog,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import type { AdminUserDetailDTO, AdminUserListItemDTO } from "@/types/api";
import { api, getErrorMessage } from "@/lib/client-api";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { copyToClipboard, formatIDR, formatNumber } from "@/lib/utils";
import { cn } from "@/lib/utils";

type TargetUser = Pick<
  AdminUserDetailDTO,
  "id" | "name" | "phone" | "email" | "role" | "status" | "balance" | "suspendedReason"
> &
  Partial<Pick<AdminUserListItemDTO, "createdAt" | "lastLoginAt">>;

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-[10.5px] text-rose-700">
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      {message}
    </div>
  );
}

export function EditUserDialog({
  user,
  adminRole,
  open,
  onOpenChange,
  onSuccess,
}: {
  user: TargetUser;
  adminRole: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const [form, setForm] = useState({ name: user.name, phone: user.phone, email: user.email ?? "", role: user.role, reason: "" });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm({ name: user.name, phone: user.phone, email: user.email ?? "", role: user.role, reason: "" });
      setError(null);
    }
  }, [open, user]);

  const mutation = useMutation({
    mutationFn: () =>
      api.patch(`/api/admin/users/${user.id}`, {
        name: form.name,
        phone: form.phone,
        email: form.email || undefined,
        role: form.role,
        reason: form.reason || undefined,
      }),
    onSuccess: () => {
      toast.success("Profil & level pengguna diperbarui.");
      onSuccess();
      onOpenChange(false);
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const roleOptions =
    adminRole === "SUPERADMIN"
      ? ["MEMBER", "AGEN", "VIP", "ADMIN", "SUPERADMIN"]
      : ["MEMBER", "AGEN", "VIP"];

  return (
    <Dialog open={open} onOpenChange={(value) => !mutation.isPending && onOpenChange(value)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Profil & Level Harga</DialogTitle>
          <DialogDescription>
            Perubahan level langsung memengaruhi harga produk yang dilihat pengguna.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setError(null);
            if (!form.name.trim() || !form.phone.trim()) {
              setError("Nama dan nomor WhatsApp wajib diisi.");
              return;
            }
            mutation.mutate();
          }}
          className="space-y-3"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Nama lengkap</Label>
              <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Nomor WhatsApp</Label>
              <Input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Email</Label>
            <Input
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              placeholder="Opsional"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Level akun</Label>
            <Select
              value={form.role}
              onChange={(event) => setForm({ ...form, role: event.target.value as typeof form.role })}
              className="h-11"
            >
              {roleOptions.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </Select>
            <p className="text-[9px] text-slate-400">
              MEMBER → harga member · AGEN → harga agen · VIP → harga VIP. Role admin hanya dapat
              diberikan Super Admin.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label>Catatan alasan (audit)</Label>
            <Textarea
              value={form.reason}
              onChange={(event) => setForm({ ...form, reason: event.target.value })}
              placeholder="Contoh: Upgrade ke Agen setelah verifikasi."
            />
          </div>
          {error ? <ErrorBox message={error} /> : null}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" variant="brand" loading={mutation.isPending}>
              <UserCog className="h-4 w-4" /> Simpan Perubahan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AdjustBalanceDialog({
  user,
  open,
  onOpenChange,
  onSuccess,
}: {
  user: TargetUser;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const [mode, setMode] = useState<"ADD" | "CUT">("ADD");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode("ADD");
      setAmount("");
      setReason("");
      setError(null);
    }
  }, [open]);

  const numeric = Number(amount || 0);
  const signed = mode === "ADD" ? numeric : -numeric;
  const after = user.balance + signed;

  const mutation = useMutation({
    mutationFn: () =>
      api.post<{ balance: number }>(`/api/admin/users/${user.id}/balance`, {
        amount: signed,
        reason,
      }),
    onSuccess: (data) => {
      toast.success(`Saldo ${user.name} diperbarui menjadi ${formatIDR(data.balance)}.`);
      onSuccess();
      onOpenChange(false);
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  return (
    <Dialog open={open} onOpenChange={(value) => !mutation.isPending && onOpenChange(value)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Inject / Potong Saldo Manual</DialogTitle>
          <DialogDescription>
            Aksi ini tercatat di WalletMutation (ADMIN_ADJUSTMENT) dan AdminAuditLog. Saldo dikunci
            dengan SELECT … FOR UPDATE.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setError(null);
            if (numeric <= 0) {
              setError("Nominal harus lebih dari 0.");
              return;
            }
            if (mode === "CUT" && numeric > user.balance) {
              setError("Nominal potong melebihi saldo pengguna.");
              return;
            }
            if (reason.trim().length < 5) {
              setError("Alasan wajib diisi minimal 5 karakter.");
              return;
            }
            mutation.mutate();
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode("ADD")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-[11px] font-bold transition",
                mode === "ADD"
                  ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-white text-slate-500"
              )}
            >
              <ArrowDownLeft className="h-3.5 w-3.5" /> Tambah Saldo
            </button>
            <button
              type="button"
              onClick={() => setMode("CUT")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-[11px] font-bold transition",
                mode === "CUT"
                  ? "border-rose-500 bg-rose-50 text-rose-700"
                  : "border-slate-200 bg-white text-slate-500"
              )}
            >
              <ArrowUpRight className="h-3.5 w-3.5" /> Potong Saldo
            </button>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
            <div>
              <p className="text-[9px] text-slate-400">Saldo saat ini</p>
              <p className="tabular text-[14px] font-extrabold text-slate-900">{formatIDR(user.balance)}</p>
            </div>
            <Wallet className="h-4 w-4 text-slate-400" />
            <div className="text-right">
              <p className="text-[9px] text-slate-400">Setelah aksi</p>
              <p
                className={cn(
                  "tabular text-[14px] font-extrabold",
                  after < 0 ? "text-rose-600" : "text-emerald-600"
                )}
              >
                {formatIDR(after)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Nominal</Label>
            <Input
              inputMode="numeric"
              value={amount ? formatNumber(Number(amount)) : ""}
              onChange={(event) => setAmount(event.target.value.replace(/\D/g, "").slice(0, 9))}
              placeholder="0"
              className="h-12 text-[18px] font-extrabold tabular"
            />
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {[10000, 25000, 50000, 100000, 250000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(String(preset))}
                  className="rounded-lg bg-slate-100 px-2 py-1 text-[9px] font-bold text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                >
                  {preset >= 1000 ? `${preset / 1000}rb` : preset}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Alasan (wajib)</Label>
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Contoh: Bonus kompensasi gangguan provider."
              maxLength={300}
            />
          </div>

          {mode === "CUT" ? (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[10px] text-amber-800">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Saldo tidak akan pernah minus. Aksi ini tidak dapat dibatalkan otomatis.
            </div>
          ) : null}
          {error ? <ErrorBox message={error} /> : null}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button
              type="submit"
              variant={mode === "ADD" ? "success" : "destructive"}
              loading={mutation.isPending}
            >
              {mode === "ADD" ? "Tambah Saldo" : "Potong Saldo"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ResetCredentialDialog({
  user,
  kind,
  open,
  onOpenChange,
  onSuccess,
}: {
  user: TargetUser;
  kind: "pin" | "password";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ value: string; message: string } | null>(null);

  useEffect(() => {
    if (open) {
      setReason("");
      setError(null);
      setResult(null);
    }
  }, [open]);

  const mutation = useMutation({
    mutationFn: () =>
      api.post<{ temporaryPin?: string; temporaryPassword?: string; message: string }>(
        `/api/admin/users/${user.id}/reset-${kind}`,
        { reason }
      ),
    onSuccess: (data) => {
      setResult({
        value: kind === "pin" ? data.temporaryPin ?? "" : data.temporaryPassword ?? "",
        message: data.message,
      });
      onSuccess();
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const label = kind === "pin" ? "PIN Transaksi" : "Password";

  return (
    <Dialog open={open} onOpenChange={(value) => !mutation.isPending && onOpenChange(value)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset {label} Pengguna</DialogTitle>
          <DialogDescription>
            {kind === "pin"
              ? "PIN lama akan diganti dengan PIN sementara 6 digit. Blokir PIN juga dibuka."
              : "Password lama akan diganti dengan password sementara yang kuat."}
          </DialogDescription>
        </DialogHeader>

        {!result ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setError(null);
              if (reason.trim().length < 5) {
                setError("Alasan wajib diisi minimal 5 karakter.");
                return;
              }
              mutation.mutate();
            }}
            className="space-y-3"
          >
            <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-[10px]">
              <p className="font-bold text-slate-700">{user.name}</p>
              <p className="text-slate-500">{user.phone} · {user.role}</p>
            </div>
            <div className="space-y-1.5">
              <Label>Alasan reset (wajib)</Label>
              <Textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder={kind === "pin" ? "Contoh: User lupa PIN dan terkunci 3x." : "Contoh: User kehilangan akses password."}
                maxLength={300}
              />
            </div>
            <div className="flex items-start gap-2 rounded-xl bg-blue-50 px-3 py-2.5 text-[10px] text-blue-700">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Kredensial sementara hanya ditampilkan sekali. Salin dan sampaikan melalui kanal aman.
            </div>
            {error ? <ErrorBox message={error} /> : null}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Batal
              </Button>
              <Button type="submit" variant="brand" loading={mutation.isPending}>
                <KeyRound className="h-4 w-4" /> Reset {label}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-center">
              <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-600" />
              <p className="mt-2 text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                {label} sementara
              </p>
              <p className="mt-1 font-mono text-[24px] font-extrabold tracking-[0.12em] text-slate-900">
                {result.value}
              </p>
              <button
                type="button"
                onClick={() => {
                  void copyToClipboard(result.value).then(() => toast.success("Disalin."));
                }}
                className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[9.5px] font-bold text-emerald-700 shadow-sm"
              >
                <Copy className="h-3 w-3" /> Salin
              </button>
            </div>
            <p className="text-[10px] leading-relaxed text-slate-500">{result.message}</p>
            <DialogFooter>
              <Button variant="brand" onClick={() => onOpenChange(false)}>
                Selesai
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function SuspendUserDialog({
  user,
  open,
  onOpenChange,
  onSuccess,
}: {
  user: TargetUser;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const isSuspended = user.status === "SUSPENDED";

  useEffect(() => {
    if (open) {
      setReason(isSuspended ? "Pemulihan akses akun oleh admin." : "");
      setError(null);
    }
  }, [open, isSuspended]);

  const mutation = useMutation({
    mutationFn: () =>
      api.post(`/api/admin/users/${user.id}/status`, {
        status: isSuspended ? "ACTIVE" : "SUSPENDED",
        reason,
      }),
    onSuccess: () => {
      toast.success(isSuspended ? "Akun berhasil diaktifkan kembali." : "Akun berhasil diblokir.");
      onSuccess();
      onOpenChange(false);
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  return (
    <Dialog open={open} onOpenChange={(value) => !mutation.isPending && onOpenChange(value)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isSuspended ? "Aktifkan Kembali Akun" : "Blokir Akun Pengguna"}</DialogTitle>
          <DialogDescription>
            {isSuspended
              ? "Pengguna akan dapat login dan bertransaksi kembali."
              : "Akses login dan seluruh transaksi akan langsung diblokir."}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setError(null);
            if (reason.trim().length < 5) {
              setError("Alasan wajib diisi minimal 5 karakter.");
              return;
            }
            mutation.mutate();
          }}
          className="space-y-3"
        >
          <div className="rounded-xl bg-slate-50 px-3 py-2.5">
            <p className="text-[11px] font-bold text-slate-800">{user.name}</p>
            <p className="text-[9.5px] text-slate-500">{user.phone} · {user.role}</p>
          </div>
          {isSuspended && user.suspendedReason ? (
            <div className="rounded-xl bg-rose-50 px-3 py-2.5 text-[10px] text-rose-700">
              <p className="font-bold">Alasan blokir saat ini</p>
              <p className="mt-0.5">{user.suspendedReason}</p>
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label>Alasan (wajib, tercatat di audit)</Label>
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={isSuspended ? "Alasan pengaktifan kembali" : "Contoh: Indikasi penyalahgunaan akun."}
              maxLength={300}
            />
          </div>
          {!isSuspended ? (
            <div className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-[10px] leading-relaxed text-rose-700">
              <Ban className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Tindakan ini instan. Session aktif tidak dapat dipakai untuk transaksi karena API
              memeriksa status akun pada setiap request.
            </div>
          ) : null}
          {error ? <ErrorBox message={error} /> : null}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button
              type="submit"
              variant={isSuspended ? "success" : "destructive"}
              loading={mutation.isPending}
            >
              {isSuspended ? (
                <>
                  <CheckCircle2 className="h-4 w-4" /> Aktifkan Akun
                </>
              ) : (
                <>
                  <Ban className="h-4 w-4" /> Blokir Akun
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ActionLoading() {
  return <span className="inline-flex h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />;
}

export function PinSecurityNote({ locked }: { locked: boolean }) {
  if (!locked) return null;
  return (
    <div className="flex items-center gap-1 text-[9px] font-semibold text-rose-600">
      <LockKeyhole className="h-3 w-3" /> PIN terkunci
    </div>
  );
}
