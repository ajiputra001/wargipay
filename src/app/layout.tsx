import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/app/providers";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: {
    default: "Wargipay — Pulsa, Data, Token PLN & PPOB",
    template: "%s · Wargipay",
  },
  description:
    "Wargipay adalah aplikasi PPOB all-in-one: pulsa semua operator, paket data, token listrik PLN, top-up e-wallet, voucher game, streaming, dan pembayaran tagihan.",
  applicationName: "Wargipay",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Wargipay",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  keywords: ["Wargipay", "PPOB", "pulsa", "paket data", "token PLN", "top up e-wallet", "voucher game"],
};

export const viewport: Viewport = {
  themeColor: "#2468F7",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
