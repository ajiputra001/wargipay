/**
 * Sinkron katalog Digiflazz dari terminal (tanpa lewat HTTP admin).
 *
 *   npm run sync:digiflazz
 *
 * Berguna saat price-list sedang kena limit di UI: jalankan sekali ketika
 * limit sudah reset. Produk game/streaming dikecualikan karena ditangani
 * VIP Reseller.
 */
import { prisma } from "@/lib/prisma";
import { fetchDigiflazzPriceList } from "@/lib/providers/digiflazz";
import { syncCatalogFromProvider } from "@/lib/services/catalog-sync";

async function main() {
  console.log("Mengambil price-list Digiflazz (prepaid)…");
  const prepaid = await fetchDigiflazzPriceList("prepaid", { force: true });
  if (!prepaid.items) {
    console.error("Gagal:", prepaid.error ?? "price-list tidak tersedia");
    process.exitCode = 1;
    return;
  }
  console.log(`Diterima ${prepaid.items.length} produk.`);

  const result = await syncCatalogFromProvider(prepaid.items, [], {
    provider: "DIGIFLAZZ",
    excludeCategories: ["game"],
  });
  console.log("Sinkron selesai:", result);

  const total = await prisma.product.count({ where: { isActive: true } });
  console.log(`Total produk aktif di database: ${total}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
