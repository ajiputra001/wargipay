import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { PascabayarView } from "@/components/member/pascabayar-view";

export const metadata: Metadata = { title: "Pembayaran Tagihan" };

export default async function PascabayarPage({ searchParams }: { searchParams: Promise<{ category?: string | string[] }> }) {
  const user = await requireUser("/pascabayar");
  const requested = (await searchParams).category;
  const category = typeof requested === "string" ? requested : "pascabayar";
  if (category !== "pascabayar" && !await prisma.productCategory.findFirst({ where: { slug: category, type: "PASCABAYAR", isActive: true }, select: { id: true } })) notFound();
  return (
    <PascabayarView
      key={category}
      category={category}
      initialBalance={Number(user.wallet?.balance ?? 0)}
      initialPinSet={Boolean(user.pinHash)}
    />
  );
}
