/**
 * Diagnostik cepat provider H2H tanpa membuka panel admin.
 *
 *   npm run provider:check
 *
 * Menampilkan status konfigurasi, saldo, dan pesan mentah dari provider
 * (termasuk peringatan whitelist IP dari VIP Reseller).
 */
import { getDigiflazzBalance, isDigiflazzConfigured } from "@/lib/providers/digiflazz";
import {
  extractRejectedIp,
  fetchVipaymentPriceList,
  getVipaymentProfile,
  isVipaymentConfigured,
} from "@/lib/providers/vipayment";

async function main() {
  console.log("=== VIP Reseller ===");
  console.log("konfigurasi:", isVipaymentConfigured() ? "OK" : "BELUM DIISI");
  if (isVipaymentConfigured()) {
    const profile = await getVipaymentProfile();
    console.log("saldo:", profile.balance ?? "-");
    console.log("akun:", profile.profile?.username ?? "-", profile.profile?.level ?? "");
    console.log("pesan:", profile.message ?? "-");
    if (profile.ipBlocked) {
      const ip = extractRejectedIp(profile.message);
      console.log("⚠️  IP server belum di-whitelist di dashboard VIP Reseller.");
      console.log(`   Whitelist IP yang harus diisi: ${ip ?? "(tidak terdeteksi)"}`);
      console.log("   Catatan: 192.168.x.x / 10.x.x.x / 127.0.0.1 = IP lokal, tidak akan cocok.");
    }

    const catalog = await fetchVipaymentPriceList();
    console.log("layanan prabayar:", catalog.prepaidCount, "· game:", catalog.gameCount);
    if (catalog.error) console.log("error katalog:", catalog.error);
  }

  console.log("\n=== Digiflazz ===");
  console.log("konfigurasi:", isDigiflazzConfigured() ? "OK" : "BELUM DIISI");
  if (isDigiflazzConfigured()) {
    const balance = await getDigiflazzBalance();
    console.log("saldo:", balance.balance ?? "-");
    console.log("pesan:", balance.message ?? "-");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
