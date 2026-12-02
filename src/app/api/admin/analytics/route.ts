import { startOfDay, startOfMonth, startOfWeek, subDays } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import { prisma } from "@/lib/prisma";
import { requireApiAdmin, withApi } from "@/lib/api";
import { serializeDeposit, serializeTransaction } from "@/lib/serializers";
import { toInt } from "@/lib/money";
import { getDigiflazzBalance, isDigiflazzConfigured } from "@/lib/providers/digiflazz";
import { getVipaymentBalance, isVipaymentConfigured } from "@/lib/providers/vipayment";

export const GET = withApi(async () => {
  await requireApiAdmin();

  const chartStart = startOfDay(subDays(new Date(), 13));
  const [
    walletAgg,
    userCount,
    depositAgg,
    txAgg,
    successCount,
    pendingDeposits,
    pendingDepositAgg,
    pendingTransactions,
    chartTransactions,
    recentTransactions,
    recentDeposits,
    providerBalance,
    vipaymentBalance,
  ] = await Promise.all([
    prisma.wallet.aggregate({ _sum: { balance: true } }),
    prisma.user.count(),
    prisma.deposit.aggregate({ where: { status: "SUCCESS" }, _sum: { totalAmount: true } }),
    prisma.transaction.aggregate({
      where: { status: "SUCCESS" },
      _sum: { sellPrice: true, profit: true },
      _count: true,
    }),
    prisma.transaction.count({ where: { status: "SUCCESS" } }),
    prisma.deposit.count({ where: { status: "PENDING" } }),
    prisma.deposit.aggregate({ where: { status: "PENDING" }, _sum: { totalAmount: true } }),
    prisma.transaction.count({ where: { status: "PENDING" } }),
    prisma.transaction.findMany({
      where: { status: "SUCCESS", createdAt: { gte: chartStart } },
      select: { sellPrice: true, profit: true, createdAt: true },
    }),
    prisma.transaction.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { user: { select: { id: true, name: true, phone: true } } },
    }),
    prisma.deposit.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { user: { select: { name: true, phone: true } } },
    }),
    getDigiflazzBalance(),
    getVipaymentBalance(),
  ]);

  const today = startOfDay(new Date());
  const week = startOfWeek(new Date(), { weekStartsOn: 1 });
  const month = startOfMonth(new Date());
  const [todayProfit, weekProfit, monthProfit] = await Promise.all([
    prisma.transaction.aggregate({
      where: { status: "SUCCESS", createdAt: { gte: today } },
      _sum: { profit: true },
    }),
    prisma.transaction.aggregate({
      where: { status: "SUCCESS", createdAt: { gte: week } },
      _sum: { profit: true },
    }),
    prisma.transaction.aggregate({
      where: { status: "SUCCESS", createdAt: { gte: month } },
      _sum: { profit: true },
    }),
  ]);

  const chartMap = new Map<string, { omzet: number; profit: number; transactions: number }>();
  for (let i = 13; i >= 0; i--) {
    const date = subDays(new Date(), i);
    const key = formatInTimeZone(date, "Asia/Jakarta", "yyyy-MM-dd");
    chartMap.set(key, { omzet: 0, profit: 0, transactions: 0 });
  }
  for (const tx of chartTransactions) {
    const key = formatInTimeZone(tx.createdAt, "Asia/Jakarta", "yyyy-MM-dd");
    const entry = chartMap.get(key);
    if (!entry) continue;
    entry.omzet += toInt(tx.sellPrice);
    entry.profit += toInt(tx.profit);
    entry.transactions += 1;
  }

  const chart = Array.from(chartMap.entries()).map(([date, value]) => ({
    date,
    label: formatInTimeZone(`${date}T12:00:00Z`, "Asia/Jakarta", "d MMM"),
    ...value,
  }));

  return {
    totalUserBalance: toInt(walletAgg._sum.balance ?? 0),
    totalDeposit: toInt(depositAgg._sum.totalAmount ?? 0),
    totalOmzet: toInt(txAgg._sum.sellPrice ?? 0),
    totalProfit: toInt(txAgg._sum.profit ?? 0),
    profitToday: toInt(todayProfit._sum.profit ?? 0),
    profitWeek: toInt(weekProfit._sum.profit ?? 0),
    profitMonth: toInt(monthProfit._sum.profit ?? 0),
    totalUsers: userCount,
    totalTransactions: txAgg._count,
    successTransactions: successCount,
    pendingDeposits,
    pendingDepositValue: toInt(pendingDepositAgg._sum.totalAmount ?? 0),
    pendingTransactions,
    providerBalance: providerBalance.balance,
    providerConfigured: isDigiflazzConfigured(),
    providerBalanceMessage: providerBalance.message ?? null,
    vipaymentBalance: vipaymentBalance.balance,
    vipaymentConfigured: isVipaymentConfigured(),
    vipaymentBalanceMessage: vipaymentBalance.message ?? null,
    chart,
    recentTransactions: recentTransactions.map((tx) => serializeTransaction(tx, true)),
    recentDeposits: recentDeposits.map(serializeDeposit),
  };
});
