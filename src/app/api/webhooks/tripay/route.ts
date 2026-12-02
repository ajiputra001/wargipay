import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { completeDepositFromProvider } from "@/lib/services/deposit-service";
import { markDirectPaymentPaid } from "@/lib/services/transaction-service";
import { mapTripayStatus, verifyTripaySignature } from "@/lib/providers/tripay";

type TripayCallback = {
  reference?: string;
  merchant_ref?: string;
  payment_method?: string;
  payment_name?: string;
  customer_name?: string;
  total_amount?: number;
  status?: string;
  paid_at?: number;
};

/**
 * Tripay payment callback.
 * Signature = HMAC-SHA256(rawBody, TRIPAY_PRIVATE_KEY) in X-Callback-Signature.
 * Idempotent by locking the deposit row and only transitioning PENDING.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("X-Callback-Signature");

  if (!verifyTripaySignature(rawBody, signature)) {
    return NextResponse.json({ success: false, message: "Invalid signature" }, { status: 401 });
  }

  let body: TripayCallback;
  try {
    body = JSON.parse(rawBody) as TripayCallback;
  } catch {
    return NextResponse.json({ success: false, message: "Invalid JSON" }, { status: 400 });
  }

  if (!body.merchant_ref) {
    return NextResponse.json({ success: false, message: "merchant_ref required" }, { status: 400 });
  }

  const deposit = await prisma.deposit.findUnique({ where: { refId: body.merchant_ref } });
  if (!deposit) {
    // Mungkin pembayaran langsung untuk transaksi produk.
    const direct = await prisma.transaction.findUnique({ where: { refId: body.merchant_ref } });
    if (!direct) {
      return NextResponse.json({ success: false, message: "Reference not found" }, { status: 404 });
    }

    const directStatus = mapTripayStatus(body.status);
    if (directStatus === "SUCCESS") {
      await markDirectPaymentPaid({
        refId: body.merchant_ref,
        paymentRef: body.reference ?? null,
        paidAmount: typeof body.total_amount === "number" ? body.total_amount : null,
        method: body.payment_method ?? "QRIS",
      });
    } else if (directStatus === "EXPIRED" || directStatus === "FAILED") {
      await prisma.transaction.updateMany({
        where: { refId: body.merchant_ref, status: "AWAITING_PAYMENT" },
        data: {
          status: directStatus === "EXPIRED" ? "EXPIRED" : "FAILED",
          failureReason: directStatus === "EXPIRED" ? "Pembayaran kedaluwarsa" : "Pembayaran gagal",
        },
      });
    }
    return NextResponse.json({ success: true });
  }

  if (
    typeof body.total_amount === "number" &&
    Math.round(body.total_amount) !== Math.round(Number(deposit.totalAmount))
  ) {
    return NextResponse.json({ success: false, message: "Amount mismatch" }, { status: 400 });
  }

  const mapped = mapTripayStatus(body.status);

  if (mapped !== "PENDING") {
    await completeDepositFromProvider({
      refId: body.merchant_ref,
      providerRef: body.reference,
      status: mapped,
      note:
        mapped === "EXPIRED"
          ? "Pembayaran kedaluwarsa."
          : mapped === "FAILED"
            ? "Pembayaran gagal / dibatalkan."
            : "Pembayaran diterima.",
    });
  }

  return NextResponse.json({ success: true });
}
