"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, ChevronRight, Gamepad2, Search, Smartphone, Wallet, Zap } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { OperatorLogo } from "@/components/operator-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckoutDialog } from "@/components/member/checkout-dialog";
import { MemberEmptyState } from "@/components/member/member-empty-state";
import { ProductDetailDialog } from "@/components/member/product-detail-dialog";
import { useProductBrands, useProducts } from "@/hooks/use-categories";
import { useRecentNumbers } from "@/hooks/use-recent-numbers";
import { useSession, useWallet } from "@/hooks/use-session";
import { api, getErrorMessage } from "@/lib/client-api";
import { getMemberService } from "@/lib/member-catalog";
import { phoneInputState } from "@/lib/operators";
import { familySortWeight } from "@/lib/product-family";
import { cn, formatIDR, isValidPhone, normalizePhone, plainText } from "@/lib/utils";
import type { ProductCategoryDTO, ProductDTO } from "@/types/api";

type PLNInquiry = {
  customerNo: string;
  customerName: string;
  tariff: string;
  power: string;
  segment: string;
  inquiryToken: string;
};
type Order = "price-asc" | "price-desc" | "name";
type Category = Pick<ProductCategoryDTO, "slug" | "name" | "type" | "description" | "icon">;

const PAGE_SIZE = 24;
const cardGrid = "grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 2xl:grid-cols-3";
const panel = "space-y-4 rounded-2xl border bg-white p-4 shadow-sm";
const walletNames: Record<string, string> = {
  DANA: "DANA", GOPAY: "GoPay", OVO: "OVO", SHOPEEPAY: "ShopeePay", LINKAJA: "LinkAja",
};

function walletGroup(product: ProductDTO) {
  return walletNames[product.operator] ?? (product.brand?.trim() || "Dompet digital lainnya");
}

function matchesWords(label: string, search: string) {
  return search.trim().toLowerCase().split(/\s+/).every((word) => label.toLowerCase().includes(word));
}

function BrandPicker({ query, selected, onSelect, label }: {
  query: ReturnType<typeof useProductBrands>;
  selected: string;
  onSelect: (brand: string) => void;
  label: string;
}) {
  const [search, setSearch] = useState("");

  if (selected) return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-blue-50 px-3 py-2">
      <span className="min-w-0 break-words text-sm font-bold text-blue-950">{selected}</span>
      <Button type="button" variant="ghost" size="sm" onClick={() => onSelect("")}>Ganti</Button>
    </div>
  );
  if (query.isLoading) return <Skeleton className="h-20 rounded-xl" />;
  if (query.isError && !query.data) return (
    <MemberEmptyState title="Daftar pilihan gagal dimuat" description="Muat ulang untuk melihat pilihan yang tersedia." retry={() => void query.refetch()} busy={query.isFetching} />
  );
  if (!query.data?.length) return null;

  const brands = query.data.filter(({ brand }) => matchesWords(brand, search));
  return (
    <div className="space-y-3">
      <Label htmlFor="service-brand-search">Pilih {label}</Label>
      <Input id="service-brand-search" placeholder={`Cari ${label}`} value={search} maxLength={80} onChange={(event) => setSearch(event.target.value)} leadingIcon={<Search className="size-4" aria-hidden="true" />} />
      {brands.length ? (
        <div className="grid max-h-52 grid-cols-2 gap-2 overflow-y-auto p-1" aria-label={`Pilihan ${label}`}>
          {brands.map(({ brand, inStock }) => (
            <button key={brand} type="button" onClick={() => { setSearch(""); onSelect(brand); }} className="focus-ring min-w-0 break-words rounded-xl border px-2.5 py-2 text-left text-sm font-semibold hover:border-blue-300 hover:bg-blue-50">
              {brand}<span className="mt-0.5 block text-xs font-normal text-slate-600">{inStock} produk</span>
            </button>
          ))}
        </div>
      ) : <p className="text-sm text-slate-600">Tidak ada pilihan yang cocok.</p>}
    </div>
  );
}

export function ServicePurchaseView({ category, memberId, sessionPhone, initialBalance, initialPinSet }: {
  category: Category;
  memberId: string;
  sessionPhone: string;
  initialBalance: number;
  initialPinSet: boolean;
}) {
  const { kind, description } = getMemberService(category);
  const phone = kind === "phone";
  const ewallet = kind === "ewallet";
  const meter = kind === "pln";
  const game = kind === "game";
  const branded = game || kind === "voucher";
  const session = useSession();
  const wallet = useWallet();
  const recent = useRecentNumbers(`${memberId}-${category.slug}`);

  const [rawNumber, setRawNumber] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [brand, setBrand] = useState("");
  const [walletChoice, setWalletChoice] = useState("");
  const [family, setFamily] = useState("");
  const [search, setSearch] = useState("");
  const [order, setOrder] = useState<Order>("price-asc");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [detailProduct, setDetailProduct] = useState<ProductDTO | null>(null);
  const [checkoutProduct, setCheckoutProduct] = useState<ProductDTO | null>(null);

  const phoneState = phoneInputState(rawNumber);
  const customerNo = phone || ewallet ? normalizePhone(rawNumber.replace(/\D/g, "")) : rawNumber.trim();
  const operator = phone && isValidPhone(customerNo) ? phoneState.operator : null;
  const balance = wallet.data?.balance ?? initialBalance;
  const pinSet = session.data?.pinSet ?? initialPinSet;

  const brands = useProductBrands({ category: category.slug, enabled: branded });
  const needsBrand = branded && Boolean(brands.data?.length);
  const ready = (!phone || Boolean(operator)) && (!branded || (Boolean(brands.data) && (!needsBrand || Boolean(brand))));
  const products = useProducts({ category: category.slug, operator: operator?.id, brand: brand || undefined, enabled: ready });
  const walletGroups = useMemo(() => ewallet ? Array.from(new Set((products.data ?? []).map(walletGroup))).sort() : [], [ewallet, products.data]);
  const selectedWallet = walletGroups.includes(walletChoice) ? walletChoice : (walletGroups.length === 1 ? walletGroups[0] : "");

  const families = useMemo(() => {
    if (category.slug !== "paket-data") return [];
    const counts = new Map<string, number>();
    for (const product of products.data ?? []) {
      const name = product.family?.trim() || "Reguler";
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort(([a], [b]) => familySortWeight(a) - familySortWeight(b) || a.localeCompare(b, "id"));
  }, [category.slug, products.data]);
  const chosenFamily = families.some(([name]) => name === family) ? family : "";
  const matchingProducts = useMemo(() => (products.data ?? [])
    .filter((product) => (!ewallet || walletGroup(product) === selectedWallet) && (!chosenFamily || (product.family?.trim() || "Reguler") === chosenFamily) && matchesWords(`${product.name} ${product.validity ?? ""} ${product.family ?? ""}`, search))
    .sort((a, b) => order === "name" ? a.name.localeCompare(b.name, "id") : (order === "price-asc" ? a.price - b.price : b.price - a.price) || a.name.localeCompare(b.name, "id")), [products.data, ewallet, selectedWallet, chosenFamily, search, order]);

  const meterCheck = useMutation({ mutationFn: (number: string) => api.post<PLNInquiry>("/api/inquiry/pln", { customerNo: number }) });
  const checkedMeter = meterCheck.data?.customerNo === customerNo ? meterCheck.data : null;
  const validMeter = /^\d{11,12}$/.test(customerNo);

  function resetFilters() {
    setFamily("");
    setSearch("");
    setVisibleCount(PAGE_SIZE);
  }

  function changeNumber(value: string) {
    const next = phone || ewallet ? value.replace(/[^\d+]/g, "").slice(0, 16) : meter ? value.replace(/\D/g, "").slice(0, 12) : value.slice(0, 40);
    if (phone && phoneInputState(next).operator?.id !== phoneState.operator?.id) resetFilters();
    if (meter) meterCheck.reset();
    setRawNumber(next);
  }

  function buyHint(product: ProductDTO) {
    if ((phone || ewallet) && !isValidPhone(customerNo)) return "Masukkan nomor HP Indonesia yang valid pada formulir tujuan.";
    if (phone && product.operator !== operator?.id) return "Produk tidak cocok dengan operator nomor tujuan.";
    if (ewallet && selectedWallet !== walletGroup(product)) return "Pilih dompet digital untuk akun tujuan.";
    if (meter && !validMeter) return "Masukkan nomor meter atau ID pelanggan PLN (11–12 digit).";
    if (meter && product.provider === "DIGIFLAZZ" && !checkedMeter) return "Cek ID pelanggan sebelum membeli token ini.";
    if (game && customerNo.length < 4) return "Masukkan User ID game pada formulir tujuan.";
    if (product.requiresZone && !zoneId.trim()) return "Isi Zone ID pada formulir tujuan untuk produk ini.";
    if (!phone && !ewallet && !meter && !game && customerNo.length < 3) return "Masukkan email, nomor HP, atau ID akun yang dituju.";
    return null;
  }

  function startCheckout(product: ProductDTO) {
    if (buyHint(product) || !product.inStock) return;
    setDetailProduct(null);
    setCheckoutProduct(product);
    if (phone || ewallet || meter) recent.add(customerNo);
  }

  const brandLabel = game ? "game" : category.slug === "apps" ? "aplikasi" : "layanan";
  const targetLabel = phone || ewallet ? "Nomor HP tujuan" : meter ? "ID pelanggan / nomor meter" : game ? "User ID" : "Email, nomor HP, atau ID akun";
  const targetIcon = meter ? <Zap className="size-4" /> : game ? <Gamepad2 className="size-4" /> : <Smartphone className="size-4" />;
  const waitingForWallet = ewallet && walletGroups.length > 1 && !selectedWallet;
  const emptyTitle = operator ? `Produk ${operator.name} belum tersedia` : "Belum ada produk tersedia";
  const validPhone = isValidPhone(customerNo);

  return (
    <>
      <PageHeader title={category.name} subtitle="Prabayar" backHref="/layanan" right={
        <Link href="/deposit" title="Isi saldo Wargipay" className="focus-ring flex min-w-0 items-center gap-1.5 rounded-xl bg-blue-50 px-2.5 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100 sm:text-sm">
          <Wallet className="size-4 shrink-0" aria-hidden="true" /><span className="break-words">{formatIDR(balance)}</span>
        </Link>
      } />

      <main className="member-main">
        <p className="text-sm text-slate-600">{plainText(description, { inline: true, maxLength: 200 })}</p>
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.55fr)] lg:gap-6">
          <section className={panel} aria-labelledby="service-target-heading">
            <div>
              <h2 className="text-base font-bold" id="service-target-heading">Tujuan transaksi</h2>
              <p className="mt-1 text-sm text-slate-600">Pastikan nomor atau akun tujuan sudah benar.</p>
            </div>

            {branded ? <BrandPicker query={brands} selected={brand} label={brandLabel} onSelect={(value) => { setBrand(value); setZoneId(""); resetFilters(); }} /> : null}

            {ewallet && walletGroups.length ? (
              <div className="space-y-2">
                <Label htmlFor="service-wallet">Dompet digital</Label>
                <select id="service-wallet" value={selectedWallet} onChange={(event) => { setWalletChoice(event.target.value); resetFilters(); }} className="focus-ring min-h-11 w-full rounded-xl border bg-white px-3 text-sm">
                  <option value="" disabled>Pilih dompet digital</option>
                  {walletGroups.map((group) => <option key={group}>{group}</option>)}
                </select>
              </div>
            ) : null}

            <form className="space-y-2" onSubmit={(event) => {
              event.preventDefault();
              if (meter && validMeter && !meterCheck.isPending) meterCheck.mutate(customerNo);
            }}>
              <div className="flex flex-wrap items-center justify-between gap-x-2">
                <Label htmlFor="service-target">{targetLabel}</Label>
                {(phone || ewallet) && sessionPhone ? (
                  <button type="button" className="focus-ring rounded-md py-2 text-xs font-bold text-blue-800 hover:underline" onClick={() => changeNumber(sessionPhone)}>Gunakan nomor saya</button>
                ) : null}
              </div>
              <div className={cn("grid gap-2", meter && "grid-cols-[minmax(0,1fr)_auto]")}>
                <Input
                  id="service-target"
                  type={phone || ewallet ? "tel" : "text"}
                  inputMode={phone || ewallet ? "tel" : meter ? "numeric" : game ? "numeric" : undefined}
                  autoComplete={phone || ewallet ? "tel" : "off"}
                  value={rawNumber}
                  placeholder={phone || ewallet ? "08xxxxxxxxxx" : meter ? "11–12 digit" : game ? "Contoh: 123456789" : "Masukkan akun tujuan"}
                  onChange={(event) => changeNumber(event.target.value)}
                  aria-describedby={phone ? "service-phone-hint" : undefined}
                  leadingIcon={targetIcon}
                  className="h-11 min-w-0 text-base"
                />
                {meter ? <Button type="submit" variant="outline" size="sm" className="h-11" disabled={!validMeter} loading={meterCheck.isPending}>Cek ID</Button> : null}
              </div>
            </form>

            {phone ? (
              <div id="service-phone-hint" role="status" className={cn("flex items-center gap-2.5 rounded-xl p-2.5 text-sm", operator ? "bg-emerald-50 text-emerald-900" : "bg-slate-50 text-slate-700")}>
                {operator ? <OperatorLogo operator={operator.id} size="sm" /> : <Smartphone className="size-4 shrink-0" aria-hidden="true" />}
                <div className="min-w-0">
                  {operator ? <><p className="font-semibold">{operator.name} terdeteksi</p><p className="break-words text-xs">Nomor tujuan: {customerNo}</p></> : (
                    <p>{validPhone ? "Operator nomor ini belum dikenali. Periksa kembali nomornya." : "Masukkan nomor HP lengkap untuk melihat produk sesuai operator."}</p>
                  )}
                </div>
              </div>
            ) : null}

            {game ? (
              <div className="space-y-2">
                <Label htmlFor="service-zone">Zone ID (jika diperlukan)</Label>
                <Input id="service-zone" inputMode="numeric" placeholder="Contoh: 2145" value={zoneId} onChange={(event) => setZoneId(event.target.value.replace(/\D/g, "").slice(0, 20))} />
              </div>
            ) : null}

            {meter ? (
              checkedMeter ? (
                <div role="status" className="flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <div className="min-w-0 break-words">
                    <p className="font-bold">{checkedMeter.customerName}</p>
                    <p className="text-xs">{[checkedMeter.customerNo, checkedMeter.tariff, checkedMeter.power, checkedMeter.segment].filter(Boolean).join(" · ")}</p>
                  </div>
                </div>
              ) : meterCheck.isError ? (
                <p role="alert" className="flex gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-800"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{getErrorMessage(meterCheck.error)}</p>
              ) : <p className="text-sm text-slate-600">Gunakan Cek ID untuk memastikan nama pelanggan sebelum membeli token.</p>
            ) : null}

            {(phone || ewallet || meter) && recent.numbers.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-600">Terakhir dipilih:</span>
                {recent.numbers.map((number) => <button type="button" key={number} onClick={() => changeNumber(number)} className="focus-ring rounded-lg bg-slate-100 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-800">{number}</button>)}
              </div>
            ) : null}
          </section>

          <section className="min-w-0 space-y-3" aria-labelledby="service-products-heading">
            <div>
              <h2 className="text-lg font-bold tracking-tight" id="service-products-heading">{meter ? "Pilih nominal token" : "Pilih produk"}</h2>
              <p className="text-sm text-slate-600">{operator ? `Hanya menampilkan produk ${operator.name}.` : "Lihat detail dan harga sebelum membayar."}</p>
            </div>
            {!ready ? (
              phone ? <MemberEmptyState title={validPhone ? "Operator belum dikenali" : "Masukkan nomor tujuan"} description={validPhone ? "Produk operator lain tidak ditampilkan agar tidak salah tujuan." : "Pilihan pulsa atau paket akan muncul setelah nomor lengkap dan operator dikenali."} icon={Smartphone} /> : (
                brands.isLoading ? <Skeleton className="h-32 rounded-2xl" /> : <MemberEmptyState title={`Pilih ${brandLabel} terlebih dahulu`} description="Pilihan produk akan muncul setelah layanan dipilih." />
              )
            ) : products.isLoading ? (
              <div className={cardGrid} role="status">
                <span className="sr-only">Memuat produk</span>
                {[0, 1, 2, 3].map((index) => <Skeleton className="h-28 rounded-2xl" key={index} />)}
              </div>
            ) : products.isError && !products.data ? (
              <MemberEmptyState title="Katalog belum dapat dimuat" description="Periksa koneksi, lalu coba muat ulang." busy={products.isFetching} retry={() => void products.refetch()} />
            ) : !products.data?.length ? (
              <MemberEmptyState title={emptyTitle} description={phone ? "Coba nomor lain atau kembali ke katalog layanan." : "Silakan cek kembali nanti atau pilih kategori lain."} link={{ href: "/layanan", label: "Lihat kategori lain" }} />
            ) : waitingForWallet ? (
              <MemberEmptyState title="Pilih dompet digital terlebih dahulu" description="Nominal yang sesuai akan tampil setelah dompet digital dipilih." icon={Wallet} />
            ) : (
              <>
                <div className="space-y-2 rounded-2xl border bg-white p-3">
                  <Input type="search" aria-label="Cari produk" value={search} maxLength={80} onChange={(event) => { setSearch(event.target.value); setVisibleCount(PAGE_SIZE); }} placeholder="Cari nama atau masa aktif produk" leadingIcon={<Search className="size-4" aria-hidden="true" />} />
                  <div className="flex flex-wrap gap-2">
                    {families.length > 1 ? (
                      <select aria-label="Jenis paket" value={chosenFamily} onChange={(event) => { setFamily(event.target.value); setVisibleCount(PAGE_SIZE); }} className="focus-ring min-h-10 w-full min-w-0 flex-1 rounded-lg border bg-white px-2 text-xs font-medium">
                        <option value="">Semua paket</option>
                        {families.map(([name, count]) => <option key={name} value={name}>{name} ({count})</option>)}
                      </select>
                    ) : null}
                    <select aria-label="Urutan produk" value={order} onChange={(event) => { setOrder(event.target.value as Order); setVisibleCount(PAGE_SIZE); }} className="focus-ring min-h-10 min-w-0 rounded-lg border bg-white px-2 text-xs font-medium">
                      <option value="price-asc">Harga terendah</option>
                      <option value="price-desc">Harga tertinggi</option>
                      <option value="name">Nama A–Z</option>
                    </select>
                  </div>
                </div>
                <p className="text-xs font-medium text-slate-600" role="status">{matchingProducts.length} produk ditemukan</p>
                {matchingProducts.length ? (
                  <div className={cardGrid}>
                    {matchingProducts.slice(0, visibleCount).map((product) => (
                      <button type="button" key={product.id} onClick={() => setDetailProduct(product)} className="focus-ring group flex min-w-0 flex-col gap-2 rounded-2xl border bg-white p-3.5 text-left shadow-sm transition hover:border-blue-300 hover:shadow-md">
                        <span className="break-words text-sm font-bold leading-snug text-slate-900">{product.name}</span>
                        {product.validity ? <span className="w-fit max-w-full break-words rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{product.validity}</span> : null}
                        <span className="mt-auto flex items-center justify-between gap-1 pt-1 text-sm font-extrabold text-blue-800 sm:text-base">
                          <span className="min-w-0 break-words tabular-nums">{formatIDR(product.price)}</span><ChevronRight className="size-4 shrink-0" aria-hidden="true" />
                        </span>
                      </button>
                    ))}
                  </div>
                ) : <MemberEmptyState title="Tidak ada produk yang cocok" description="Ubah kata kunci atau jenis paket yang dipilih." />}
                {matchingProducts.length > visibleCount ? (
                  <Button type="button" variant="outline" className="w-full" onClick={() => setVisibleCount((current) => current + PAGE_SIZE)}>Muat lebih banyak</Button>
                ) : null}
              </>
            )}
          </section>
        </div>
      </main>

      <ProductDetailDialog
        product={detailProduct}
        familyLabel={detailProduct?.family}
        buyHint={detailProduct ? buyHint(detailProduct) : null}
        open={Boolean(detailProduct)}
        onOpenChange={(open) => { if (!open) setDetailProduct(null); }}
        onBuy={startCheckout}
      />

      <CheckoutDialog
        product={checkoutProduct}
        customerNo={customerNo}
        zoneId={game ? zoneId : undefined}
        inquiryToken={checkedMeter?.inquiryToken}
        customerName={checkedMeter?.customerName}
        balance={balance}
        pinSet={pinSet}
        open={Boolean(checkoutProduct)}
        onOpenChange={(open) => { if (!open) setCheckoutProduct(null); }}
      />
    </>
  );
}
