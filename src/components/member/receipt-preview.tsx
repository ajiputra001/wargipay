"use client";

import { forwardRef } from "react";
import type { TransactionDTO } from "@/types/api";
import { formatDate, formatIDR, formatNumber } from "@/lib/utils";

export const ReceiptPreview = forwardRef<
  HTMLDivElement,
  {
    transaction: TransactionDTO;
    price: number;
    agentName: string;
  }
>(function ReceiptPreview({ transaction, price, agentName }, ref) {
  const sn = transaction.sn?.replace(/\s/g, "") ?? "";
  return (
    <div className="flex justify-center">
      <div
        ref={ref}
        className="receipt-paper w-[304px] rounded-[3px] border border-slate-200 px-4 py-4 text-slate-900 shadow-[0_8px_30px_-16px_rgba(15,23,42,0.25)]"
        style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}
      >
        <div className="text-center">
          <img
            src="/logo-wargipay.png"
            alt="Wargipay"
            style={{ height: 30, width: "auto", margin: "0 auto", display: "block" }}
          />
          <p style={{ fontSize: 8, letterSpacing: "0.18em", color: "#64748B", marginTop: 5 }}>
            STRUK TRANSAKSI
          </p>
        </div>

        <div className="my-3 border-t border-dashed border-slate-300" />

        <div className="space-y-1" style={{ fontSize: 8.5 }}>
          <Row label="REF ID" value={transaction.refId} />
          <Row label="TANGGAL" value={formatDate(transaction.createdAt)} />
          <Row label="STATUS" value={transaction.status === "SUCCESS" ? "LUNAS" : transaction.status} />
        </div>

        <div className="my-3 border-t border-dashed border-slate-300" />

        <div>
          <p style={{ fontSize: 8, color: "#64748B" }}>PRODUK</p>
          <p style={{ fontSize: 10.5, fontWeight: 800, marginTop: 2 }}>{transaction.productName}</p>
          <div className="mt-2 space-y-1" style={{ fontSize: 8.5 }}>
            <Row label="TUJUAN" value={transaction.customerNo} />
            {transaction.customerName ? <Row label="NAMA" value={transaction.customerName} /> : null}
            {transaction.zoneId ? <Row label="ZONE" value={transaction.zoneId} /> : null}
          </div>
        </div>

        {sn ? (
          <>
            <div className="my-3 border-t border-dashed border-slate-300" />
            <p style={{ fontSize: 8, color: "#64748B" }}>
              {transaction.productType === "PLN_TOKEN" ? "TOKEN LISTRIK" : "SERIAL NUMBER"}
            </p>
            <p
              style={{
                fontSize: transaction.productType === "PLN_TOKEN" ? 10 : 9,
                fontWeight: 800,
                letterSpacing: transaction.productType === "PLN_TOKEN" ? "0.6px" : "0",
                wordBreak: "break-all",
                marginTop: 3,
              }}
            >
              {transaction.productType === "PLN_TOKEN"
                ? sn.replace(/(.{4})/g, "$1 ").trim()
                : sn}
            </p>
          </>
        ) : null}

        <div className="my-3 border-t border-dashed border-slate-300" />

        <div className="flex items-end justify-between">
          <div>
            <p style={{ fontSize: 8, color: "#64748B" }}>TOTAL BAYAR</p>
            <p style={{ fontSize: 8.5, color: "#64748B", marginTop: 2 }}>
              {transaction.provider === "MANUAL" ? "Manual" : "H2H · Instan"}
            </p>
          </div>
          <p style={{ fontFamily: "sans-serif", fontSize: 19, fontWeight: 900, letterSpacing: "-0.5px" }}>
            {formatIDR(price)}
          </p>
        </div>

        <div className="my-3 border-t border-dashed border-slate-300" />

        <div className="text-center" style={{ fontSize: 7.8, color: "#64748B", lineHeight: 1.6 }}>
          <p>Struk dibuat oleh {agentName || "Agen Wargipay"}</p>
          <p>Simpan struk ini sebagai bukti transaksi.</p>
          <p style={{ marginTop: 4, color: "#334155", fontWeight: 700 }}>Terima kasih telah berbelanja.</p>
          <p style={{ marginTop: 4 }}>CS Wargipay · Layanan Pelanggan</p>
          <p style={{ letterSpacing: "0.14em" }}>WARGIPAY · BAYAR & ISI ULANG</p>
        </div>

        <div className="mt-3 flex items-center justify-center gap-1">
          {Array.from({ length: 32 }).map((_, index) => (
            <span
              key={index}
              style={{
                display: "inline-block",
                width: index % 3 === 0 ? 2 : 1,
                height: 18,
                background: "#0F172A",
              }}
            />
          ))}
        </div>
        <p className="mt-1 text-center" style={{ fontSize: 7, letterSpacing: "0.28em" }}>
          {transaction.refId.replace(/-/g, " ")}
        </p>
        <p className="mt-1 text-center" style={{ fontSize: 7, color: "#94A3B8" }}>
          {formatNumber(price)} · {formatDate(transaction.createdAt, { withTime: false })}
        </p>
      </div>
    </div>
  );
});

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <span style={{ color: "#64748B", flexShrink: 0 }}>{label}</span>
      <span style={{ fontWeight: 700, textAlign: "right", wordBreak: "break-word" }}>{value}</span>
    </div>
  );
}
