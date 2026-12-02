"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Landmark,
  Link2,
  Loader2,
  MessageCircle,
  QrCode,
  RefreshCw,
  Save,
  Settings,
  ShieldCheck,
  Webhook,
  XCircle,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { api, getErrorMessage } from "@/lib/client-api";
import { AdminPageHeading } from "@/components/admin/page-heading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { copyToClipboard, formatIDR } from "@/lib/utils";
type SettingsData = {
  brandTagline: string;
  whatsappGatewayUrl: string;
  whatsappSender: string;
  bankBca: string;
  bankBcaName: string;
  bankBri: string;
  bankBriName: string;
  defaultMarkupMember: number;
  defaultMarkupAgen: number;
  defaultMarkupVip: number;
  maintenanceMode: boolean;
};

type SettingsResponse = {
  settings: SettingsData;
  providers: {
    digiflazzConfigured: boolean;
    digiflazzWebhookConfigured: boolean;
    vipaymentConfigured: boolean;
    autogopayConfigured: boolean;
    tripayConfigured: boolean;
    whatsappConfigured: boolean;
  };
};

export function AdminSettingsView() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["admin-settings"],
    queryFn: () => api.get<SettingsResponse>("/api/admin/settings"),
  });

  const [form, setForm] = useState<SettingsData | null>(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (query.data?.settings) setForm(query.data.settings);
  }, [query.data]);

  const mutation = useMutation({
    mutationFn: () => api.put<SettingsData>("/api/admin/settings", form),
    onSuccess: () => {
      toast.success("Pengaturan berhasil disimpan.");
      queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
      queryClient.invalidateQueries({ queryKey: ["admin-audit"] });
      queryClient.invalidateQueries({ queryKey: ["deposit-methods"] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  if (query.isLoading || !form) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-72" />
        <div className="grid gap-4 xl:grid-cols-3">
          <Skeleton className="h-96 rounded-2xl xl:col-span-2" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  const providers = query.data?.providers;

  return (
    <div>
      <AdminPageHeading
        title="Pengaturan Aplikasi"
        description="Atur rekening manual, gateway WhatsApp, markup default, dan status integrasi provider."
        actions={
          <Button
            variant="brand"
            size="sm"
            className="h-9"
            loading={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            <Save className="h-3.5 w-3.5" /> Simpan Pengaturan
          </Button>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <section className="surface-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <Settings className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-[12px] font-extrabold text-slate-900">Identitas & Tampilan</h2>
                <p className="text-[9px] text-slate-500">Tagline yang tampil di aplikasi member.</p>
              </div>
            </div>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Tagline brand</Label>
                <Input
                  value={form.brandTagline}
                  onChange={(event) => setForm({ ...form, brandTagline: event.target.value })}
                  placeholder="Bayar & Isi Ulang, Semudah Itu."
                />
              </div>
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-3">
                <div>
                  <p className="text-[10.5px] font-bold text-slate-800">Mode Maintenance</p>
                  <p className="text-[9px] text-slate-500">
                    Tampilkan pengumuman pemeliharaan di aplikasi member.
                  </p>
                </div>
                <Switch
                  checked={form.maintenanceMode}
                  onCheckedChange={(checked) => setForm({ ...form, maintenanceMode: checked })}
                />
              </label>
            </div>
          </section>

          <section className="surface-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <Landmark className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-[12px] font-extrabold text-slate-900">Rekening Transfer Manual</h2>
                <p className="text-[9px] text-slate-500">
                  Ditampilkan ke user saat membuat deposit manual.
                </p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { bank: "BCA", accountKey: "bankBca" as const, nameKey: "bankBcaName" as const },
                { bank: "BRI", accountKey: "bankBri" as const, nameKey: "bankBriName" as const },
              ].map((item) => (
                <div key={item.bank} className="rounded-xl border border-slate-200 p-3">
                  <div className="mb-2 flex items-center gap-1.5">
                    <span className="flex h-5 w-5 items-center justify-center rounded bg-blue-50 text-[7px] font-extrabold text-blue-700">
                      {item.bank}
                    </span>
                    <p className="text-[9.5px] font-bold text-slate-700">Bank {item.bank}</p>
                  </div>
                  <div className="space-y-2">
                    <div className="space-y-1">
                      <Label className="text-[9px]">Nomor rekening</Label>
                      <Input
                        value={form[item.accountKey]}
                        onChange={(event) => setForm({ ...form, [item.accountKey]: event.target.value })}
                        placeholder="1234567890"
                        className="h-9 text-[11px]"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[9px]">Atas nama</Label>
                      <Input
                        value={form[item.nameKey]}
                        onChange={(event) => setForm({ ...form, [item.nameKey]: event.target.value })}
                        placeholder="PT Wargipay Digital Nusantara"
                        className="h-9 text-[11px]"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="surface-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <MessageCircle className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-[12px] font-extrabold text-slate-900">WhatsApp Gateway</h2>
                <p className="text-[9px] text-slate-500">
                  Outbound hook untuk notifikasi deposit & transaksi.
                </p>
              </div>
            </div>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Gateway URL</Label>
                <Input
                  value={form.whatsappGatewayUrl}
                  onChange={(event) => setForm({ ...form, whatsappGatewayUrl: event.target.value })}
                  placeholder="https://wa-gateway.example.com/send"
                  leadingIcon={<Link2 className="h-4 w-4" />}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Nomor pengirim</Label>
                <Input
                  value={form.whatsappSender}
                  onChange={(event) => setForm({ ...form, whatsappSender: event.target.value })}
                  placeholder="6281234567890"
                  leadingIcon={<MessageCircle className="h-4 w-4" />}
                />
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-[9px] leading-relaxed text-slate-500">
                Token gateway disimpan aman di environment variable{" "}
                <code className="rounded bg-white px-1 font-mono text-[8.5px]">WHATSAPP_GATEWAY_TOKEN</code>.
                Semua percobaan notifikasi tersimpan di <strong>NotificationLog</strong>.
              </div>
            </div>
          </section>

          <section className="surface-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                <Banknote className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-[12px] font-extrabold text-slate-900">Rekomendasi Markup Produk Baru</h2>
                <p className="text-[9px] text-slate-500">
                  Nilai awal yang otomatis terisi saat admin menambah produk baru.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { role: "Member", key: "defaultMarkupMember" as const },
                { role: "Agen", key: "defaultMarkupAgen" as const },
                { role: "VIP", key: "defaultMarkupVip" as const },
              ].map((item) => (
                <div key={item.key} className="space-y-1.5">
                  <Label>{item.role} (%)</Label>
                  <div className="relative">
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      value={form[item.key]}
                      onChange={(event) =>
                        setForm({ ...form, [item.key]: Number(event.target.value) })
                      }
                      className="h-10 pr-7 text-[11px] font-semibold"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">%</span>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[8.5px] text-slate-400">
              Markup per produk tetap menjadi prioritas utama. Ubah di menu Produk & Markup.
            </p>
          </section>

          <div className="flex justify-end">
            <Button variant="brand" loading={mutation.isPending} onClick={() => mutation.mutate()}>
              <Save className="h-4 w-4" /> Simpan Semua Pengaturan
            </Button>
          </div>
        </div>

        <div className="space-y-4">
          <section className="surface-card overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-3.5">
              <h2 className="text-[12px] font-extrabold text-slate-900">Status Integrasi</h2>
              <p className="text-[9px] text-slate-500">Konfigurasi dibaca dari environment server.</p>
            </div>
            <div className="divide-y divide-slate-100">
              <ProviderRow
                title="VIP Reseller H2H"
                subtitle="Pulsa, data, PLN, e-wallet, game"
                configured={providers?.vipaymentConfigured ?? false}
                icon={Zap}
              />
              <ProviderRow
                title="Digiflazz H2H"
                subtitle="Pascabayar & fallback"
                configured={providers?.digiflazzConfigured ?? false}
                icon={Webhook}
              />
              <ProviderRow
                title="AutoGoPay QRIS"
                subtitle="Deposit QRIS otomatis (GoPay/ShopeePay)"
                configured={providers?.autogopayConfigured ?? false}
                icon={QrCode}
              />
              <ProviderRow
                title="Tripay Payments"
                subtitle="Virtual Account (QRIS opsional)"
                configured={providers?.tripayConfigured ?? false}
                icon={CheckCircle2}
              />
              <ProviderRow
                title="WhatsApp Gateway"
                subtitle="Notifikasi outbound"
                configured={providers?.whatsappConfigured ?? false}
                icon={MessageCircle}
              />
              <ProviderRow
                title="Webhook Secret Digiflazz"
                subtitle="Verifikasi callback transaksi"
                configured={providers?.digiflazzWebhookConfigured ?? false}
                icon={ShieldCheck}
              />
            </div>
            <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="h-3 w-3 text-slate-400" />
                <p className="text-[8.5px] leading-relaxed text-slate-500">
                  Kredensial production hanya dibaca dari environment server. Tidak ada mode
                  simulasi — transaksi provider akan gagal jika kredensial belum diisi.
                </p>
              </div>
            </div>
          </section>

          <ProviderDiagnosticsCard />

          <section className="surface-card overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-3.5">
              <h2 className="text-[12px] font-extrabold text-slate-900">Webhook Endpoint</h2>
              <p className="text-[9px] text-slate-500">Daftarkan URL ini di dashboard provider.</p>
            </div>
            <div className="space-y-2 p-4">
              {[
                { label: "AutoGoPay Callback", path: "/api/webhooks/autogopay" },
                { label: "VIP Reseller Callback", path: "/api/webhooks/vipayment" },
                { label: "Digiflazz Callback", path: "/api/webhooks/digiflazz" },
                { label: "Tripay Callback", path: "/api/webhooks/tripay" },
              ].map((item) => (
                <div key={item.path} className="rounded-xl border border-slate-200 p-2.5">
                  <p className="text-[8.5px] font-bold text-slate-500">{item.label}</p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <code className="truncate font-mono text-[8.5px] text-blue-700">
                      {origin}
                      {item.path}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        void copyToClipboard(`${origin}${item.path}`).then(() =>
                          toast.success("URL webhook disalin.")
                        );
                      }}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500 hover:text-blue-600"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="surface-card p-4">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-white">
                <KeyRound className="h-3.5 w-3.5" />
              </span>
              <h2 className="text-[11px] font-extrabold text-slate-900">Environment Penting</h2>
            </div>
            <div className="mt-2 space-y-1.5">
              {[
                "DATABASE_URL",
                "AUTH_SECRET",
                "VIPAYMENT_API_ID",
                "VIPAYMENT_API_KEY",
                "AUTOGOPAY_API_KEY",
                "DIGIFLAZZ_USERNAME",
                "DIGIFLAZZ_API_KEY",
                "TRIPAY_API_KEY",
                "TRIPAY_PRIVATE_KEY",
                "TRIPAY_MERCHANT_CODE",
                "WHATSAPP_GATEWAY_TOKEN",
              ].map((variable) => (
                <div key={variable} className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5">
                  <code className="font-mono text-[8px] text-slate-600">{variable}</code>
                  <span className="text-[7.5px] font-bold text-slate-400">.env</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[8.5px] leading-relaxed text-slate-400">
              Jangan pernah menyimpan kredensial production di database atau source code.
            </p>
          </section>

          <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3.5">
            <p className="flex items-center gap-1.5 text-[9.5px] font-bold text-blue-800">
              <ShieldCheck className="h-3.5 w-3.5" /> Keamanan webhook
            </p>
            <p className="mt-1 text-[8.5px] leading-relaxed text-blue-700">
              Tripay diverifikasi HMAC-SHA256 <code className="font-mono">X-Callback-Signature</code>.
              Digiflazz diverifikasi HMAC-SHA256 secret header. Keduanya idempoten: callback berulang
              tidak akan menambah saldo dua kali.
            </p>
            <a
              href="https://developer.tripay.co.id"
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-[8.5px] font-bold text-blue-700 hover:underline"
            >
              Dokumentasi Tripay <ArrowRight className="h-2.5 w-2.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

type ProviderDiagnostics = {
  digiflazz: {
    configured: boolean;
    balance: number | null;
    message: string | null;
  };
  vipayment: {
    configured: boolean;
    balance: number | null;
    message: string | null;
    ipBlocked: boolean;
    detectedIp: string | null;
    username: string | null;
    level: string | null;
  };
  autogopay: {
    configured: boolean;
    ok: boolean;
    message: string | null;
  };
};

function ProviderDiagnosticsCard() {
  const query = useQuery({
    queryKey: ["admin-provider-diagnostics"],
    queryFn: () => api.get<ProviderDiagnostics>("/api/admin/providers"),
    staleTime: 60_000,
    retry: false,
  });

  const rows = [
    {
      key: "vipayment",
      label: "VIP Reseller",
      data: query.data?.vipayment,
      extra: query.data?.vipayment?.username
        ? `Akun ${query.data.vipayment.username}${query.data.vipayment.level ? ` · ${query.data.vipayment.level}` : ""}`
        : null,
    },
    {
      key: "digiflazz",
      label: "Digiflazz",
      data: query.data?.digiflazz,
      extra: null,
    },
    {
      key: "autogopay",
      label: "AutoGoPay QRIS",
      data: query.data
        ? {
            configured: query.data.autogopay.configured,
            balance: null,
            message: query.data.autogopay.message,
            ipBlocked: false,
          }
        : undefined,
      extra: query.data?.autogopay.ok ? "Koneksi OK (read-only)" : null,
    },
  ];

  return (
    <section className="surface-card overflow-hidden">
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-4 py-3.5">
        <div>
          <h2 className="text-[12px] font-extrabold text-slate-900">Tes Koneksi Provider</h2>
          <p className="text-[9px] text-slate-500">Saldo deposit &amp; pesan error langsung dari API.</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="h-7 px-2"
          loading={query.isFetching}
          onClick={() => void query.refetch()}
        >
          <RefreshCw className="h-3 w-3" /> Cek
        </Button>
      </div>
      <div className="divide-y divide-slate-100">
        {rows.map((row) => (
          <div key={row.key} className="px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-bold text-slate-800">{row.label}</p>
              {row.data?.configured ? (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[8px] font-bold text-emerald-600">
                  Terhubung
                </span>
              ) : (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[8px] font-bold text-amber-600">
                  Belum diatur
                </span>
              )}
            </div>
            <p className="tabular mt-0.5 text-[12px] font-extrabold text-slate-900">
              {query.isLoading
                ? "Memuat…"
                : row.data?.balance !== null && row.data?.balance !== undefined
                  ? formatIDR(row.data.balance)
                  : "Tidak tersedia"}
            </p>
            {row.extra ? <p className="text-[8px] text-slate-400">{row.extra}</p> : null}
            {row.data?.message ? (
              <p
                className={
                  "vipayment" === row.key && query.data?.vipayment.ipBlocked
                    ? "mt-1 rounded-md bg-rose-50 px-2 py-1 text-[8px] leading-relaxed text-rose-700"
                    : "mt-1 text-[8px] leading-relaxed text-slate-400"
                }
              >
                {row.data.message}
              </p>
            ) : null}
            {"vipayment" === row.key && query.data?.vipayment.ipBlocked ? (
              <div className="mt-2 rounded-lg border border-rose-200 bg-white p-2">
                <p className="text-[7.5px] font-bold uppercase tracking-[0.12em] text-rose-500">
                  IP publik server ini (yang harus di-whitelist)
                </p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <code className="font-mono text-[10px] font-extrabold text-rose-800">
                    {query.data?.vipayment.detectedIp ?? "tidak terdeteksi"}
                  </code>
                  {query.data?.vipayment.detectedIp ? (
                    <button
                      type="button"
                      onClick={() => {
                        const ip = query.data?.vipayment.detectedIp;
                        if (!ip) return;
                        void copyToClipboard(ip).then(() =>
                          toast.success("IP server disalin. Tempel ke Whitelist IP VIP Reseller.")
                        );
                      }}
                      className="flex h-6 items-center gap-1 rounded-md bg-rose-600 px-2 text-[8px] font-bold text-white hover:bg-rose-700"
                    >
                      <Copy className="h-2.5 w-2.5" /> Salin
                    </button>
                  ) : null}
                </div>
                <p className="mt-1 text-[8px] leading-relaxed text-slate-500">
                  192.168.x.x / 10.x.x.x / 127.0.0.1 adalah IP lokal — tidak akan pernah cocok.
                  Isi dengan IP publik di atas, simpan, lalu klik <b>Cek</b>.
                </p>
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}

function ProviderRow({
  title,
  subtitle,
  configured,
  icon: Icon,
}: {
  title: string;
  subtitle: string;
  configured: boolean;
  icon: typeof Webhook;
}) {
  return (
    <div className="flex items-center gap-2.5 px-4 py-3">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold text-slate-800">{title}</p>
        <p className="text-[8.5px] text-slate-400">{subtitle}</p>
      </div>
      {configured ? (
        <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[8px] font-bold text-emerald-600">
          <Check className="h-2.5 w-2.5" /> Terhubung
        </span>
      ) : (
        <span className="flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[8px] font-bold text-amber-600">
          <XCircle className="h-2.5 w-2.5" /> Belum
        </span>
      )}
    </div>
  );
}
