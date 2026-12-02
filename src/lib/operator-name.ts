const NAMES: Record<string, string> = {
  TELKOMSEL: "Telkomsel",
  INDOSAT: "Indosat Ooredoo",
  XL: "XL Axiata",
  AXIS: "AXIS",
  TRI: "Tri Indonesia",
  SMARTFREN: "Smartfren",
  DANA: "DANA",
  GOPAY: "GoPay",
  OVO: "OVO",
  SHOPEEPAY: "ShopeePay",
  LINKAJA: "LinkAja",
  PLN: "PLN",
  PDAM: "PDAM",
  BPJS: "BPJS Kesehatan",
  INTERNET: "Internet & TV",
  GAME: "Voucher Game",
  OTHER: "Lainnya",
};

export function operatorName(operator: string | null | undefined) {
  if (!operator) return "-";
  return NAMES[operator] ?? operator;
}
