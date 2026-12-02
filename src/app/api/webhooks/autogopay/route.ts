import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { completeDepositFromProvider } from "@/lib/services/deposit-service";
import { markDirectPaymentPaid } from "@/lib/services/transaction-service";
import { verifyAutogopaySignature } from "@/lib/providers/autogopay";

type AutogopayCallback = {
  event?: string;
  timestamp?: string;
  transaction?: {
    transaction_id?: string;
    order_id?: string;
    amount?: number | string;
    status?: string;
    payment_method?: string;
    paid_at?: string;
  };
};

/**
 * Webhook AutoGoPay.
 * Header X-Signature = HMAC-SHA256(rawBody, AUTOGOPAY_API_KEY).
 * Idempoten: hanya transisi PENDING → SUCCESS.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-signature");

  if (!verifyAutogopaySignature(rawBody, signature)) {
    return NextResponse.json({ success: false, message: "Invalid signature" }, { status: 401 });
  }

  let body: AutogopayCallback;
  try {
    body = JSON.parse(rawBody) as AutogopayCallback;
  } catch {
    return NextResponse.json({ success: false, message: "Invalid JSON" }, { status: 400 });
  }

  const tx = body.transaction;
  const transactionId = tx?.transaction_id?.trim();
  if (!transactionId) {
    // Ping / test event tanpa transaksi.
    return NextResponse.json({ success: true, message: "Callback received" });
  }

  const deposit = await prisma.deposit.findFirst({
    where: { providerRef: transactionId, provider: "AUTOGOPAY" },
    orderBy: { createdAt: "desc" },
  });

  const status = (tx?.status ?? "").trim().toUpperCase();
  const paid = status === "PAID" || status === "SETTLEMENT" || status === "SUCCESS";

  // Bukan deposit? Mungkin pembayaran langsung (beli produk tanpa top-up).
  if (!deposit) {
    const direct = await prisma.transaction.findFirst({
      where: { paymentRef: transactionId, paymentProvider: "AUTOGOPAY" },
      orderBy: { createdAt: "desc" },
    });
    if (!direct) {
      return NextResponse.json({ success: true, message: "Reference not found (ignored)" });
    }
    if (!paid) {
      return NextResponse.json({ success: true, message: "Ignored status" });
    }
    await markDirectPaymentPaid({
      refId: direct.refId,
      paymentRef: transactionId,
      paidAmount: Number(tx?.amount ?? 0),
      method: tx?.payment_method ?? "QRIS",
    });
    return NextResponse.json({ success: true, message: "Transaction payment processed" });
  }

  if (!paid) {
    return NextResponse.json({ success: true, message: "Ignored status" });
  }

  const paidAmount = Number(tx?.amount ?? 0);
  if (paidAmount > 0 && Math.round(paidAmount) !== Math.round(Number(deposit.totalAmount))) {
    await prisma.deposit.update({
      where: { id: deposit.id },
      data: { note: `Nominal callback tidak cocok (Rp${paidAmount})` },
    });
    return NextResponse.json({ success: false, message: "Amount mismatch" }, { status: 400 });
  }

  await completeDepositFromProvider({
    refId: deposit.refId,
    providerRef: transactionId,
    status: "SUCCESS",
    note: `Dibayar via AutoGoPay (${tx?.payment_method ?? "QRIS"})`,
  });

  return NextResponse.json({ success: true, message: "Callback processed" });
}

/** Beberapa panel memakai GET untuk uji endpoint. */
export async function GET() {
  return NextResponse.json({ success: true, message: "AutoGoPay webhook ready" });
}
