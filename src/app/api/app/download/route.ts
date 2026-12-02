import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Unduhan APK dengan header anti-cache.
 *
 * Berkas statis di `public/` disajikan Next dengan `Cache-Control: max-age=14400`,
 * sehingga Cloudflare / cache perantara bisa menyajikan APK versi lama sampai
 * 4 jam setelah rilis — pengguna mengunduh versi lama dan pembaruan "tidak
 * pernah berhasil". Route ini selalu membaca berkas terbaru dari disk.
 */
export async function GET(): Promise<Response> {
  const file = path.join(process.cwd(), "public", "wargipay.apk");
  let size = 0;
  try {
    const stat = await fs.stat(file);
    size = stat.size;
  } catch {
    return new Response("APK belum tersedia", { status: 404 });
  }

  const stream = Readable.toWeb(createReadStream(file)) as ReadableStream;
  return new Response(stream, {
    headers: {
      "Content-Type": "application/vnd.android.package-archive",
      "Content-Length": String(size),
      "Content-Disposition": 'attachment; filename="wargipay.apk"',
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      Pragma: "no-cache",
    },
  });
}
