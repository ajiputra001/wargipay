import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { runCatalogSync } from "@/lib/services/sync-service";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function lockFile() {
  return path.join(process.cwd(), "var", "sync.lock");
}

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get("authorization");
  if (header?.toLowerCase().startsWith("bearer ") && header.slice(7).trim() === secret) {
    return true;
  }
  return new URL(req.url).searchParams.get("token") === secret;
}

/**
 * Sinkronisasi katalog otomatis (cron).
 *
 * Dipanggil systemd timer di server tiap 30 menit:
 *   curl -H "Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/sync-products
 *
 * Produk baru di Digiflazz / VIP Reseller akan muncul di web & aplikasi tanpa
 * admin harus menekan tombol sinkron.
 */
async function handle(req: Request) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json(
      { success: false, message: "CRON_SECRET belum diset di environment." },
      { status: 503 }
    );
  }
  if (!authorized(req)) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const lock = lockFile();
  try {
    const stat = await fs.stat(lock);
    if (Date.now() - stat.mtimeMs < 10 * 60_000) {
      return NextResponse.json({
        success: true,
        skipped: true,
        message: "Sinkronisasi sebelumnya masih berjalan.",
      });
    }
  } catch {
    // belum ada lock
  }

  await fs.mkdir(path.dirname(lock), { recursive: true });
  await fs.writeFile(lock, String(process.pid));

  const started = Date.now();
  try {
    const url = new URL(req.url);
    // Pascabayar ikut secara default; ?pasca=0 menonaktifkannya bila perlu.
    const pascaParam = url.searchParams.get("pasca");
    const includePasca = pascaParam === null ? true : pascaParam !== "0";
    const targetParam = url.searchParams.get("target");
    const target =
      targetParam === "digiflazz" || targetParam === "vipayment" ? targetParam : "all";
    const summary = await runCatalogSync({ target, split: true, includePasca });
    return NextResponse.json({ success: true, durationMs: Date.now() - started, ...summary });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        durationMs: Date.now() - started,
        message: error instanceof Error ? error.message : "Gagal sinkronisasi katalog.",
      },
      { status: 500 }
    );
  } finally {
    try {
      await fs.unlink(lock);
    } catch {}
  }
}

export async function GET(req: Request) {
  return handle(req);
}

export async function POST(req: Request) {
  return handle(req);
}
