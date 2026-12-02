import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logDigiflazzCallback, verifyDigiflazzSignature } from "@/lib/providers/digiflazz";
import { finalizeFailure, finalizeSuccess } from "@/lib/services/transaction-service";

type DigiflazzCallback = {
  data?: {
    ref_id?: string;
    status?: string;
    sn?: string;
    message?: string;
    customer_no?: string;
    buyer_sku_code?: string;
  };
  ref_id?: string;
  status?: string;
  sn?: string;
  message?: string;
  refId?: string;
  event?: string;
};

/**
 * Digiflazz webhook.
 * Header resmi: X-Hub-Signature: sha1=HMAC_SHA1(rawBody, DIGIFLAZZ_WEBHOOK_SECRET)
 * Idempoten: hanya transisi PENDING → SUCCESS/FAILED.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature");

  if (!verifyDigiflazzSignature(rawBody, signature)) {
    return NextResponse.json({ success: false, message: "Invalid signature" }, { status: 401 });
  }

  let body: DigiflazzCallback;
  try {
    body = JSON.parse(rawBody) as DigiflazzCallback;
  } catch {
    return NextResponse.json({ success: false, message: "Invalid JSON" }, { status: 400 });
  }

  const data = (body.data ?? body) as {
    ref_id?: string;
    status?: string;
    sn?: string;
    message?: string;
  };
  const refId = data.ref_id ?? body.refId;

  // Ping event / webhook test tidak memiliki ref_id.
  if (!refId) {
    return NextResponse.json({ success: true, message: "Webhook received" });
  }

  const transaction = await prisma.transaction.findUnique({ where: { refId } });
  if (!transaction) {
    return NextResponse.json({ success: false, message: "Transaction not found" }, { status: 404 });
  }

  await logDigiflazzCallback(refId, body);

  const status = (data.status ?? "").trim().toLowerCase();
  if (status === "sukses" || status === "success") {
    await finalizeSuccess(refId, data.sn ?? transaction.sn ?? undefined, refId);
  } else if (status === "gagal" || status === "failed" || status === "error") {
    await finalizeFailure(refId, data.message ?? "Transaksi gagal di provider.");
  }

  return NextResponse.json({ success: true, message: "Callback processed" });
}
