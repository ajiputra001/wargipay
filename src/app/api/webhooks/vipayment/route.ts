import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  logVipaymentCallback,
  parseVipaymentStatus,
  verifyVipaymentSignature,
} from "@/lib/providers/vipayment";
import { finalizeFailure, finalizeSuccess } from "@/lib/services/transaction-service";

type VipCallbackRow = {
  trxid?: string;
  data?: string;
  zone?: string;
  service?: string;
  status?: string;
  note?: string;
  price?: number | string;
  message?: string;
};

type VipCallbackBody = {
  result?: boolean;
  data?: VipCallbackRow | VipCallbackRow[] | string;
  message?: string;
  trxid?: string;
  status?: string;
  note?: string;
};

/**
 * Webhook VIP Reseller (VIPayment).
 *
 * Header resmi: `X-Client-Signature: md5(API ID + API KEY)`.
 * Body dapat berupa satu objek atau array; ID yang dikirim adalah `trxid`
 * milik provider (disimpan di Transaction.providerRef saat order).
 *
 * Idempoten: hanya transisi PENDING → SUCCESS/FAILED.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature =
    request.headers.get("x-client-signature") ?? request.headers.get("x-signature");

  if (!verifyVipaymentSignature(signature)) {
    await logVipaymentCallback({ rawBody }, undefined, "Invalid signature");
    return NextResponse.json({ success: false, message: "Invalid signature" }, { status: 401 });
  }

  let body: VipCallbackBody;
  try {
    body = JSON.parse(rawBody) as VipCallbackBody;
  } catch {
    await logVipaymentCallback({ rawBody }, undefined, "Invalid JSON");
    return NextResponse.json({ success: false, message: "Invalid JSON" }, { status: 400 });
  }

  const rows: VipCallbackRow[] = Array.isArray(body.data)
    ? body.data
    : body.data && typeof body.data === "object"
      ? [body.data as VipCallbackRow]
      : [{ trxid: body.trxid, status: body.status, note: body.note }];

  let processed = 0;

  for (const row of rows) {
    const trxid = (row.trxid ?? "").trim();
    // Callback tester / ping tidak menyertakan trxid.
    if (!trxid) continue;

    const transaction = await prisma.transaction.findFirst({
      where: { providerRef: trxid, provider: "VIPAYMENT" },
      orderBy: { createdAt: "desc" },
    });

    if (!transaction) {
      await logVipaymentCallback(body, trxid, "Transaction not found");
      continue;
    }

    await logVipaymentCallback(body, transaction.refId);

    const status = parseVipaymentStatus(row.status);
    if (status === "SUCCESS") {
      await finalizeSuccess(transaction.refId, row.note ?? transaction.sn ?? undefined, trxid);
      processed += 1;
    } else if (status === "FAILED") {
      await finalizeFailure(
        transaction.refId,
        row.note || body.message || "Transaksi gagal di provider."
      );
      processed += 1;
    }
    // waiting / processing → biarkan PENDING.
  }

  return NextResponse.json({
    success: true,
    message: processed > 0 ? "Callback processed" : "Callback received",
    processed,
  });
}

/** Beberapa panel memakai GET untuk uji endpoint. */
export async function GET() {
  return NextResponse.json({ success: true, message: "VIP Reseller webhook ready" });
}
