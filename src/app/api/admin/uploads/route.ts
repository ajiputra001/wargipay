import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { ApiError, requireApiAdmin, withApi } from "@/lib/api";

export const dynamic = "force-dynamic";

const MAX_BYTES = 5 * 1024 * 1024;
const EXT_BY_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

/**
 * Unggah gambar (banner promosi / lampiran broadcast) ke `public/uploads/media`.
 * Server menjalankan Next.js sendiri, jadi file statis langsung tersaji.
 */
export const POST = withApi(async (req) => {
  await requireApiAdmin();

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new ApiError(400, "INVALID_FORM", "Unggahan harus berupa multipart/form-data.");
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    throw new ApiError(400, "FILE_REQUIRED", "Pilih file gambar terlebih dahulu.");
  }
  if (file.size <= 0) throw new ApiError(400, "EMPTY_FILE", "File kosong.");
  if (file.size > MAX_BYTES) {
    throw new ApiError(413, "FILE_TOO_LARGE", "Ukuran gambar maksimal 5 MB.");
  }

  const ext = EXT_BY_MIME[file.type];
  if (!ext) {
    throw new ApiError(415, "UNSUPPORTED_TYPE", "Format gambar harus PNG, JPG, WEBP, atau GIF.");
  }

  // Disimpan di luar `public/` karena Next hanya menyajikan berkas public
  // yang sudah ada saat build. Dilayani lewat /api/media/[...].
  const dir = path.join(process.cwd(), "var", "uploads");
  await fs.mkdir(dir, { recursive: true });

  const name = `media-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(path.join(dir, name), buffer);

  return { url: `/api/media/${name}`, size: file.size, type: file.type };
});
