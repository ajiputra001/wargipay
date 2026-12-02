import { Prisma, type MarkupType, type Product, type ProductMarkup, type UserRole } from "@prisma/client";

export const D = (value: Prisma.Decimal.Value = 0) => new Prisma.Decimal(value);

export function toNumber(value: Prisma.Decimal | string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return value;
  return Number(new Prisma.Decimal(value).toFixed(2));
}

export function toInt(value: Prisma.Decimal | string | number | null | undefined): number {
  return Math.round(toNumber(value));
}

export const DEFAULT_MARKUP_PERCENT: Record<"MEMBER" | "AGEN" | "VIP", number> = {
  MEMBER: 5,
  AGEN: 3,
  VIP: 1.5,
};

export type MarkupRule = {
  role: UserRole;
  type: MarkupType;
  value: Prisma.Decimal;
};

export type ProductWithMarkups = Product & { markups: ProductMarkup[] };

export function resolveMarkup(
  product: Pick<ProductWithMarkups, "markups">,
  role: UserRole
): MarkupRule {
  const priceRole: "MEMBER" | "AGEN" | "VIP" =
    role === "AGEN" ? "AGEN" : role === "VIP" ? "VIP" : "MEMBER";
  const existing = product.markups?.find((markup) => markup.role === role);
  if (existing) {
    return { role, type: existing.type, value: existing.value };
  }
  return {
    role: priceRole,
    type: "PERCENT",
    value: D(DEFAULT_MARKUP_PERCENT[priceRole]),
  };
}

export function calculateMarkupAmount(basePrice: Prisma.Decimal, rule: MarkupRule): Prisma.Decimal {
  if (rule.type === "PERCENT") {
    return basePrice.mul(rule.value).div(100).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP);
  }
  return rule.value.toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP);
}

export function calculateSellingPrice(
  basePrice: Prisma.Decimal,
  adminFee: Prisma.Decimal,
  rule: MarkupRule
): { sellPrice: Prisma.Decimal; markupAmount: Prisma.Decimal; profit: Prisma.Decimal } {
  const markupAmount = calculateMarkupAmount(basePrice, rule);
  const sellPrice = basePrice
    .add(adminFee)
    .add(markupAmount)
    .toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP);
  return {
    sellPrice,
    markupAmount,
    profit: sellPrice.sub(basePrice),
  };
}

export function priceForRole(
  product: ProductWithMarkups,
  role: UserRole
): {
  price: number;
  basePrice: number;
  adminFee: number;
  markup: { type: MarkupType; value: number; role: UserRole };
} {
  const rule = resolveMarkup(product, role);
  const { sellPrice } = calculateSellingPrice(product.costPrice, product.adminFee, rule);
  return {
    price: toInt(sellPrice),
    basePrice: toInt(product.costPrice),
    adminFee: toInt(product.adminFee),
    markup: { type: rule.type, value: toNumber(rule.value), role: rule.role },
  };
}

export function allRolePrices(product: ProductWithMarkups) {
  const roles: UserRole[] = ["MEMBER", "AGEN", "VIP"];
  return Object.fromEntries(
    roles.map((role) => {
      const pricing = priceForRole(product, role);
      return [role, { price: pricing.price, type: pricing.markup.type, value: pricing.markup.value }];
    })
  ) as Record<"MEMBER" | "AGEN" | "VIP", { price: number; type: MarkupType; value: number }>;
}
