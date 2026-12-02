import fs from "node:fs";
import path from "node:path";
import { withApi } from "@/lib/api";
import { APP_VERSION } from "@/lib/app-version";

export const dynamic = "force-dynamic";

type VersionMeta = typeof APP_VERSION;

/**
 * Versi aktif dibaca dari `public/app-version.json` bila ada, sehingga rilis
 * APK baru cukup mengganti file JSON + APK tanpa build ulang server.
 * Bila file hilang/rusak, nilai bawaan APP_VERSION yang dipakai.
 */
function currentVersion(): VersionMeta {
  try {
    const file = path.join(process.cwd(), "public", "app-version.json");
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<VersionMeta>;
    if (typeof parsed.version === "string" && typeof parsed.versionCode === "number") {
      return { ...APP_VERSION, ...parsed } as VersionMeta;
    }
  } catch {
    // sengaja diam: fallback ke konstanta build.
  }
  return APP_VERSION;
}

/**
 * Metadata rilis aplikasi Android native (publik untuk halaman distribusi dan
 * kanal rilis; aplikasi tidak memasang APK secara otomatis).
 */
export const GET = withApi(async () => {
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const meta = currentVersion();
  return {
    ...meta,
    url: meta.url.startsWith("http")
      ? meta.url
      : `${origin.replace(/\/+$/, "")}${meta.url}`,
  };
});
