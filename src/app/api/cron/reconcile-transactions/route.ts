import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { isProviderConfigured } from "@/lib/providers";
import { retryTransaction } from "@/lib/services/transaction-service";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function isAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization");
  if (!secret || !header?.toLowerCase().startsWith("bearer ")) return false;

  const supplied = header.slice(7).trim();
  const expectedBytes = Buffer.from(secret);
  const suppliedBytes = Buffer.from(supplied);
  return (
    suppliedBytes.length === expectedBytes.length &&
    crypto.timingSafeEqual(suppliedBytes, expectedBytes)
  );
}

async function reconcile(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  const cutoff = new Date(Date.now() - 15_000);
  const pending = await prisma.transaction.findMany({
    where: {
      status: "PENDING",
      updatedAt: { lte: cutoff },
      createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      provider: { in: ["DIGIFLAZZ", "VIPAYMENT"] },
    },
    select: { refId: true, status: true, provider: true, providerRef: true, updatedAt: true },
    orderBy: { updatedAt: "asc" },
    take: 10,
  });

  let checked = 0;
  let success = 0;
  let failed = 0;
  let stillPending = 0;
  let skipped = 0;

  for (const transaction of pending) {
    if (!isProviderConfigured(transaction.provider)) {
      skipped += 1;
      continue;
    }
    if (transaction.provider === "VIPAYMENT" && !transaction.providerRef) {
      skipped += 1;
      continue;
    }

    try {
      const updated = await retryTransaction(transaction.refId);
      checked += 1;
      if (updated?.status === "SUCCESS") success += 1;
      else if (updated?.status === "FAILED" || updated?.status === "REFUNDED") failed += 1;
      else stillPending += 1;
    } catch (error) {
      console.error(`[cron:reconcile] ${transaction.refId}`, error);
      stillPending += 1;
    }
  }

  return NextResponse.json({
    success: true,
    scanned: pending.length,
    checked,
    successCount: success,
    failed,
    pending: stillPending,
    skipped,
  });
}

export async function GET(request: Request) {
  return reconcile(request);
}

export async function POST(request: Request) {
  return reconcile(request);
}
