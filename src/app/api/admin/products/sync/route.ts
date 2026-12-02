import { getRequestMeta, requireApiAdmin, withApi } from "@/lib/api";
import { recordAudit } from "@/lib/audit";
import { runCatalogSync, type SyncTarget } from "@/lib/services/sync-service";

// Sinkronisasi katalog bisa memakan waktu untuk ribuan SKU.
export const maxDuration = 300;

function parseTarget(value: unknown): SyncTarget {
  const raw = String(value ?? "all").toLowerCase();
  if (raw === "digiflazz" || raw === "vipayment" || raw === "all") return raw;
  return "all";
}

export const POST = withApi(async (req) => {
  const admin = await requireApiAdmin();
  const meta = getRequestMeta(req);
  const url = new URL(req.url);

  const target = parseTarget(url.searchParams.get("provider"));
  const split = (url.searchParams.get("scope") ?? "split").toLowerCase() !== "all";
  const includePasca = url.searchParams.get("pasca") === "1";

  const summary = await runCatalogSync({ target, split, includePasca });

  await recordAudit({
    adminId: admin.id,
    action: "SYNC_PRODUCTS",
    oldValue: { target },
    newValue: summary,
    reason: "Sinkronisasi katalog & harga dari provider H2H",
    ...meta,
  });

  return summary;
});
