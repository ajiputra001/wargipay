import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Wargipay — PPOB & Dompet Digital",
    short_name: "Wargipay",
    description:
      "Pulsa, paket data, token listrik PLN, top-up e-wallet, voucher game, dan pembayaran tagihan dalam satu aplikasi.",
    start_url: "/dashboard",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F3F6FB",
    theme_color: "#2468F7",
    categories: ["finance", "shopping", "utilities"],
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
