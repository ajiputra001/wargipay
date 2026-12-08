import { ApiError } from "@/lib/api";
import {
  fetchDigiflazzPriceList,
  isDigiflazzConfigured,
  priceListCache,
} from "@/lib/providers/digiflazz";
import type { ProviderPriceItem } from "@/lib/providers/types";
import { fetchVipaymentPriceList, isVipaymentConfigured } from "@/lib/providers/vipayment";
import { syncCatalogFromProvider, type CatalogSyncResult } from "@/lib/services/catalog-sync";

export type SyncTarget = "digiflazz" | "vipayment" | "all";

export type SyncSummary = {
  created: number;
  updated: number;
  skipped: number;
  unavailable: number;
  total: number;
  provider: string;
  providers: Array<{ provider: string; label: string; result: CatalogSyncResult }>;
  warnings: string[];
  message: string;
  syncedAt: string;
};

/**
 * Sinkronisasi katalog dari provider H2H.
 *
 * Dipakai tombol admin dan cron otomatis, supaya produk baru di Digiflazz /
 * VIP Reseller muncul tanpa perlu admin menekan tombol.
 */
export async function runCatalogSync(
  options: { target?: SyncTarget; split?: boolean; includePasca?: boolean } = {}
): Promise<SyncSummary> {
  let target = options.target ?? "all";
  const split = options.split ?? true;
  // Pascabayar selalu ikut (cache 6 jam + retry di bawah), sehingga cron
  // tidak perlu parameter khusus dan katalog tagihan tetap terjaga.
  const includePasca = options.includePasca ?? true;

  if (target === "all") {
    const digiflazzReady = isDigiflazzConfigured();
    const vipReady = isVipaymentConfigured();
    if (digiflazzReady && !vipReady) target = "digiflazz";
    else if (!digiflazzReady && vipReady) target = "vipayment";
  }

  if (target === "digiflazz" && !isDigiflazzConfigured()) {
    throw new ApiError(
      503,
      "DIGIFLAZZ_NOT_CONFIGURED",
      "Provider Digiflazz belum dikonfigurasi. Isi DIGIFLAZZ_USERNAME dan DIGIFLAZZ_API_KEY di .env."
    );
  }
  if (target === "vipayment" && !isVipaymentConfigured()) {
    throw new ApiError(
      503,
      "VIPAYMENT_NOT_CONFIGURED",
      "Provider VIP Reseller belum dikonfigurasi. Isi VIPAYMENT_API_ID dan VIPAYMENT_API_KEY di .env."
    );
  }

  const results: Array<{ provider: string; label: string; result: CatalogSyncResult }> = [];
  const warnings: string[] = [];

  if (target === "vipayment" || target === "all") {
    const catalog = await fetchVipaymentPriceList({ includePrepaid: !split });
    if (catalog.items.length === 0) {
      throw new ApiError(
        502,
        "PRICE_LIST_FAILED",
        catalog.error ??
          "Gagal mengambil daftar layanan VIP Reseller. Periksa kredensial API, whitelist IP, dan koneksi server."
      );
    }
    if (catalog.error) warnings.push(catalog.error);
    const result = await syncCatalogFromProvider(catalog.items, [], { provider: "VIPAYMENT" });
    results.push({ provider: "VIPAYMENT", label: "VIP Reseller", result });
  }

  if (target === "digiflazz" || target === "all") {
    const prepaidRes = await fetchDigiflazzPriceList("prepaid");
    if (!prepaidRes.items) {
      throw new ApiError(
        502,
        "PRICE_LIST_FAILED",
        prepaidRes.error ??
          "Gagal mengambil daftar harga Digiflazz. Periksa kredensial dan whitelist IP server."
      );
    }

    // Katalog pascabayar tidak berubah sering. Pakai cache disk/memori lebih
    // lama (6 jam) supaya tidak membakar kuota price-list Digiflazz tiap run;
    // Digiflazz membatasi frekuensi cek price-list (rc 83) dan menolak kalau
    // dua query berjalan terlalu berdekatan.
    let postpaidItems: ProviderPriceItem[] | null = null;
    let postpaidError: string | undefined;
    if (includePasca) {
      const pascaCache = priceListCache.get("pasca");
      const pascaFresh = pascaCache && Date.now() - pascaCache.at < 6 * 60 * 60 * 1000;
      if (pascaFresh) {
        postpaidItems = pascaCache.items;
      } else {
        // Jeda lebih panjang antara query prepaid dan pasca (rc 83).
        await new Promise((resolve) => setTimeout(resolve, 15_000));
        const first = await fetchDigiflazzPriceList("pasca", { force: true });
        if (first.items && first.items.length > 0) {
          postpaidItems = first.items;
        } else if (/limitasi|limit/i.test(first.error ?? "")) {
          // Kena limitasi: tunggu lalu coba sekali lagi.
          await new Promise((resolve) => setTimeout(resolve, 60_000));
          const second = await fetchDigiflazzPriceList("pasca", { force: true });
          if (second.items && second.items.length > 0) {
            postpaidItems = second.items;
          } else {
            postpaidError = second.error ?? first.error;
          }
        } else {
          postpaidError = first.error;
        }
      }
    }
    if (includePasca && !postpaidItems) {
      warnings.push(
        `Katalog pascabayar Digiflazz tidak tersedia — produk prabayar tetap disinkronkan. (${postpaidError ?? "data kosong"})`
      );
    }

    const result = await syncCatalogFromProvider(prepaidRes.items, postpaidItems ?? [], {
      provider: "DIGIFLAZZ",
      // Produk game Digiflazz kini ikut disinkronkan (mengisi katalog saat
      // VIP Reseller bermasalah). SKU Digiflazz tanpa prefix sehingga tidak
      // bentrok dengan SKU VIP yang berprefix VP-.
      excludeCategories: [],
    });
    results.push({ provider: "DIGIFLAZZ", label: "Digiflazz", result });
  }

  const totals = results.reduce(
    (acc, item) => ({
      created: acc.created + item.result.created,
      updated: acc.updated + item.result.updated,
      skipped: acc.skipped + item.result.skipped,
      unavailable: acc.unavailable + item.result.unavailable,
      total: acc.total + item.result.total,
    }),
    { created: 0, updated: 0, skipped: 0, unavailable: 0, total: 0 }
  );

  const summary = results
    .map(
      (item) =>
        `${item.label}: ${item.result.created} baru, ${item.result.updated} diperbarui, ${item.result.unavailable} stok kosong`
    )
    .join(" · ");

  return {
    ...totals,
    provider: results.length === 1 ? results[0].provider : "MULTI",
    providers: results,
    warnings,
    message: `Sinkronisasi selesai — ${summary}.`,
    syncedAt: new Date().toISOString(),
  };
}
