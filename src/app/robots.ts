import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/register"],
        disallow: ["/admin", "/admin/", "/api/", "/dashboard", "/riwayat/", "/deposit/", "/akun", "/layanan/", "/pascabayar", "/mutasi"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
