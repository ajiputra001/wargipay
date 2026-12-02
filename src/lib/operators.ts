import type { Operator } from "@prisma/client";

export type OperatorInfo = {
  id: Operator;
  name: string;
  short: string;
  prefixes: string[];
  color: string;
  bg: string;
  ring: string;
  gradient: string;
};

export const OPERATORS: OperatorInfo[] = [
  {
    id: "TELKOMSEL",
    name: "Telkomsel",
    short: "TSEL",
    prefixes: ["0811", "0812", "0813", "0821", "0822", "0823", "0851", "0852", "0853"],
    color: "#E11D48",
    bg: "#FFF1F2",
    ring: "#FECDD3",
    gradient: "from-rose-500 to-red-600",
  },
  {
    id: "INDOSAT",
    name: "Indosat Ooredoo",
    short: "ISAT",
    prefixes: ["0814", "0815", "0816", "0855", "0856", "0857", "0858"],
    color: "#F59E0B",
    bg: "#FFFBEB",
    ring: "#FDE68A",
    gradient: "from-amber-400 to-yellow-500",
  },
  {
    id: "XL",
    name: "XL Axiata",
    short: "XL",
    prefixes: ["0817", "0818", "0819", "0859", "0877", "0878"],
    color: "#2563EB",
    bg: "#EFF6FF",
    ring: "#BFDBFE",
    gradient: "from-blue-500 to-sky-500",
  },
  {
    id: "AXIS",
    name: "AXIS",
    short: "AXIS",
    prefixes: ["0831", "0832", "0833", "0838"],
    color: "#7C3AED",
    bg: "#F5F3FF",
    ring: "#DDD6FE",
    gradient: "from-violet-500 to-purple-600",
  },
  {
    id: "TRI",
    name: "Tri Indonesia",
    short: "TRI",
    prefixes: ["0895", "0896", "0897", "0898", "0899"],
    color: "#DB2777",
    bg: "#FDF2F8",
    ring: "#FBCFE8",
    gradient: "from-pink-500 to-fuchsia-600",
  },
  {
    id: "SMARTFREN",
    name: "Smartfren",
    short: "SMART",
    prefixes: ["0881", "0882", "0883", "0884", "0885", "0886", "0887", "0888", "0889"],
    color: "#DC2626",
    bg: "#FEF2F2",
    ring: "#FECACA",
    gradient: "from-red-500 to-rose-600",
  },
];

const PREFIX_MAP = new Map<string, OperatorInfo>();
for (const operator of OPERATORS) {
  for (const prefix of operator.prefixes) PREFIX_MAP.set(prefix, operator);
}

/** Detect operator from first 4 digits of a normalized number. */
export function detectOperator(phone: string | null | undefined): OperatorInfo | null {
  if (!phone) return null;
  const normalized = phone.replace(/[\s\-+().]/g, "");
  const startsWithZero = normalized.startsWith("0");
  const value = startsWithZero ? normalized : normalized.startsWith("62") ? `0${normalized.slice(2)}` : `0${normalized}`;
  if (value.length < 4) return null;
  return PREFIX_MAP.get(value.slice(0, 4)) ?? null;
}

export function getOperatorInfo(operator: string | null | undefined): OperatorInfo {
  return (
    OPERATORS.find((item) => item.id === operator) ??
    {
      id: "OTHER" as Operator,
      name: "Operator Lain",
      short: "OTHER",
      prefixes: [],
      color: "#475569",
      bg: "#F8FAFC",
      ring: "#E2E8F0",
      gradient: "from-slate-400 to-slate-500",
    }
  );
}

/** Detects input hint while user types, returning a helpful state. */
export function phoneInputState(raw: string) {
  const digits = raw.replace(/\D/g, "");
  const normalized = digits.startsWith("62")
    ? `0${digits.slice(2)}`
    : digits.startsWith("8")
      ? `0${digits}`
      : digits;
  const operator = detectOperator(normalized);
  return {
    digits,
    normalized,
    operator,
    complete: normalized.length >= 10 && normalized.length <= 13,
    validPrefix: normalized.startsWith("08"),
  };
}
