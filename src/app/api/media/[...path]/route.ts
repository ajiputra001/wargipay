import fs from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ROOTS = [
  path.join(process.cwd(), "var", "uploads"),
  // kompatibilitas: file lama yang sempat ditulis ke public/uploads
  path.join(process.cwd(), "public", "uploads"),
];

const MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

/**
 * Penyaji gambar unggahan (banner & lampiran broadcast).
 *
 * Next.js hanya menyajikan berkas `public/` yang ada saat build, sehingga
 * gambar yang diunggah admin setelah deploy tidak akan terbaca lewat
 * `/uploads/...`. Route ini membaca langsung dari disk (`var/uploads`).
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ path?: string[] }> }
): Promise<Response> {
  const { path: segments } = await context.params;
  const relative = (segments ?? []).join("/");
  if (!relative || relative.includes("..") || relative.includes("\0")) {
    return new Response("Not found", { status: 404 });
  }

  for (const root of ROOTS) {
    const file = path.join(root, relative);
    try {
      const data = await fs.readFile(file);
      const ext = path.extname(file).replace(".", "").toLowerCase();
      return new Response(new Uint8Array(data), {
        headers: {
          "Content-Type": MIME[ext] ?? "application/octet-stream",
          "Cache-Control": "public, max-age=86400",
        },
      });
    } catch {
      // coba root berikutnya
    }
  }

  return new Response("Not found", { status: 404 });
}
