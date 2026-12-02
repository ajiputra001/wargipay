import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { getMemberServiceHref } from "@/lib/member-catalog";
import { prisma } from "@/lib/prisma";
import { ServicePurchaseView } from "@/components/member/service-purchase-view";

export const metadata: Metadata = { title: "Layanan" };

export default async function ServicePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await requireUser(`/layanan/${slug}`);
  const category = await prisma.productCategory.findFirst({
    where: { slug, isActive: true },
    select: { id: true, slug: true, name: true, type: true, icon: true, description: true },
  });
  if (!category) notFound();
  if (category.type === "PASCABAYAR") redirect(getMemberServiceHref(category));
  return (
    <ServicePurchaseView
      key={category.id}
      category={category}
      memberId={user.id}
      sessionPhone={user.phone}
      initialBalance={Number(user.wallet?.balance ?? 0)}
      initialPinSet={Boolean(user.pinHash)}
    />
  );
}
