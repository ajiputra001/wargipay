"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AnalyticsDTO } from "@/types/api";
import { formatCompact, formatIDR } from "@/lib/utils";
import { cn } from "@/lib/utils";

export function RevenueChart({ data }: { data: AnalyticsDTO["chart"] }) {
  const [range, setRange] = useState<7 | 14>(14);
  const chartData = range === 7 ? data.slice(-7) : data;

  return (
    <div className="surface-card overflow-hidden">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-[13px] font-extrabold text-slate-900">Tren Omzet & Profit</h2>
          <p className="mt-0.5 text-[10px] text-slate-500">Transaksi sukses 14 hari terakhir</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 text-[9px] font-semibold text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-blue-500" /> Omzet
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> Profit
            </span>
          </div>
          <div className="flex rounded-lg bg-slate-100 p-0.5">
            {[7, 14].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setRange(value as 7 | 14)}
                className={cn(
                  "rounded-md px-2 py-1 text-[9px] font-bold transition",
                  range === value ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"
                )}
              >
                {value}H
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="h-[280px] w-full px-1 pb-2 pt-4 sm:px-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 5, right: 14, left: 2, bottom: 0 }}>
            <defs>
              <linearGradient id="omzetFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563EB" stopOpacity={0.24} />
                <stop offset="100%" stopColor="#2563EB" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="profitFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10B981" stopOpacity={0.22} />
                <stop offset="100%" stopColor="#10B981" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 9, fill: "#94A3B8" }}
              dy={8}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 9, fill: "#94A3B8" }}
              tickFormatter={(value: number) => formatCompact(value)}
              width={42}
            />
            <Tooltip
              contentStyle={{
                borderRadius: 12,
                border: "1px solid #E2E8F0",
                fontSize: 10,
                boxShadow: "0 12px 30px -12px rgba(15,23,42,0.2)",
              }}
              labelStyle={{ fontSize: 10, fontWeight: 700, color: "#0F172A", marginBottom: 4 }}
              formatter={(value, name) => [
                formatIDR(Number(value ?? 0)),
                name === "omzet" ? "Omzet" : "Profit",
              ]}
            />
            <Area
              type="monotone"
              dataKey="omzet"
              stroke="#2563EB"
              strokeWidth={2.2}
              fill="url(#omzetFill)"
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, fill: "#fff", stroke: "#2563EB" }}
            />
            <Area
              type="monotone"
              dataKey="profit"
              stroke="#10B981"
              strokeWidth={2}
              fill="url(#profitFill)"
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, fill: "#fff", stroke: "#10B981" }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
