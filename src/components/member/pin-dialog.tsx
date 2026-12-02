"use client";

import { useEffect, useRef, useState } from "react";
import { Delete, LockKeyhole, ShieldAlert, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PinDialog({
  open,
  onOpenChange,
  title = "Konfirmasi PIN Transaksi",
  description,
  loading,
  error,
  onSubmit,
  children,
  submitLabel = "Konfirmasi & Bayar",
  disabled,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  loading?: boolean;
  error?: string | null;
  onSubmit: (pin: string) => void | Promise<void>;
  children?: React.ReactNode;
  submitLabel?: string;
  disabled?: boolean;
}) {
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (open) {
      setDigits(Array(6).fill(""));
      setTouched(false);
      const timer = setTimeout(() => inputs.current[0]?.focus(), 120);
      return () => clearTimeout(timer);
    }
  }, [open]);

  const pin = digits.join("");
  const complete = pin.length === 6;

  function updateDigit(index: number, raw: string) {
    const char = raw.replace(/\D/g, "").slice(-1);
    setTouched(true);
    setDigits((current) => {
      const next = [...current];
      next[index] = char;
      return next;
    });
    if (char && index < 5) {
      inputs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
    if (event.key === "ArrowLeft" && index > 0) inputs.current[index - 1]?.focus();
    if (event.key === "ArrowRight" && index < 5) inputs.current[index + 1]?.focus();
  }

  function handlePaste(event: React.ClipboardEvent<HTMLDivElement>) {
    const text = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!text) return;
    event.preventDefault();
    const next = Array(6).fill("");
    text.split("").forEach((char, index) => {
      next[index] = char;
    });
    setDigits(next);
    setTouched(true);
    inputs.current[Math.min(text.length, 5)]?.focus();
  }

  function handleSubmit(event?: React.FormEvent) {
    event?.preventDefault();
    setTouched(true);
    if (!complete || disabled || loading) return;
    void onSubmit(pin);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !loading && onOpenChange(next)}>
      <DialogContent className="max-h-[90dvh] max-w-[420px] gap-0 overflow-y-auto p-0 sm:p-0" hideClose>
        <div className="relative overflow-hidden bg-gradient-to-br from-blue-700 via-blue-600 to-sky-500 px-5 pb-5 pt-5 text-white">
          <button
            type="button"
            onClick={() => !loading && onOpenChange(false)}
            className="absolute right-3.5 top-3.5 z-10 flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white/90 transition hover:bg-white/25 disabled:opacity-50"
            disabled={loading}
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-white/10 blur-sm" />
          <DialogHeader>
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20">
              <LockKeyhole className="h-5 w-5" />
            </span>
            <DialogTitle className="text-white">{title}</DialogTitle>
            <DialogDescription className="text-blue-100">
              {description ?? "Masukkan 6 digit PIN transaksi Wargipay Anda."}
            </DialogDescription>
          </DialogHeader>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 px-5 py-5">
          {children}

          <div>
            <div
              className="grid grid-cols-6 gap-2"
              onPaste={handlePaste}
              role="group"
              aria-label="PIN 6 digit"
            >
              {digits.map((digit, index) => (
                <input
                  key={index}
                  ref={(element) => {
                    inputs.current[index] = element;
                  }}
                  type="password"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={1}
                  disabled={disabled || loading}
                  value={digit}
                  onChange={(event) => updateDigit(index, event.target.value)}
                  onKeyDown={(event) => handleKeyDown(index, event)}
                  className={cn(
                    "h-12 w-full rounded-xl border bg-slate-50 text-center text-[18px] font-bold text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20",
                    error ? "border-rose-300" : "border-slate-200"
                  )}
                  aria-label={`Digit PIN ${index + 1}`}
                />
              ))}
            </div>

            {error ? (
              <div role="alert" className="mt-3 flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-700">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            ) : (
              <p className="mt-3 flex items-center justify-center gap-1 text-[10px] text-slate-400">
                <LockKeyhole className="h-3 w-3" />
                PIN tidak pernah ditampilkan atau dibagikan ke pihak ketiga.
              </p>
            )}
            {touched && !complete && !error ? (
              <p className="mt-2 text-center text-[10px] font-medium text-amber-600">
                PIN harus 6 digit.
              </p>
            ) : null}
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="ghost"
              className="flex-1"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="brand"
              className="flex-[1.5]"
              loading={loading}
              disabled={!complete || disabled}
            >
              {submitLabel}
            </Button>
          </DialogFooter>

          <div className="flex items-center justify-center gap-1 text-[9.5px] text-slate-400">
            <Delete className="h-3 w-3" />
            PIN salah 3x akan diblokir sementara selama 15 menit.
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
