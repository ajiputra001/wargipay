-- Pembayaran langsung (QRIS/VA) untuk transaksi, tanpa top-up saldo lebih dulu.

ALTER TYPE "TransactionStatus" ADD VALUE IF NOT EXISTS 'AWAITING_PAYMENT';
ALTER TYPE "TransactionStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';

ALTER TABLE "Transaction"
  ADD COLUMN IF NOT EXISTS "paymentProvider" "PaymentProvider",
  ADD COLUMN IF NOT EXISTS "paymentMethod" TEXT,
  ADD COLUMN IF NOT EXISTS "paymentRef" TEXT,
  ADD COLUMN IF NOT EXISTS "payUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "qrString" TEXT,
  ADD COLUMN IF NOT EXISTS "vaNumber" TEXT,
  ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "Transaction_paymentRef_idx" ON "Transaction"("paymentRef");
CREATE INDEX IF NOT EXISTS "Transaction_status_expiresAt_idx" ON "Transaction"("status", "expiresAt");
