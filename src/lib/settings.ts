import type { DepositMethod } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DEPOSIT_METHODS } from "@/lib/constants";

export type AppSettings = {
  brandTagline: string;
  whatsappGatewayUrl: string;
  whatsappSender: string;
  bankBca: string;
  bankBcaName: string;
  bankBri: string;
  bankBriName: string;
  defaultMarkupMember: number;
  defaultMarkupAgen: number;
  defaultMarkupVip: number;
  maintenanceMode: boolean;
};

const SETTINGS_KEY = "app_settings";

export const DEFAULT_SETTINGS: AppSettings = {
  brandTagline: "Bayar & Isi Ulang, Semudah Itu.",
  whatsappGatewayUrl: process.env.WHATSAPP_GATEWAY_URL ?? "",
  whatsappSender: process.env.WHATSAPP_GATEWAY_SENDER ?? "",
  bankBca: process.env.MANUAL_BANK_BCA ?? "",
  bankBcaName: process.env.MANUAL_BANK_BCA_NAME ?? "",
  bankBri: process.env.MANUAL_BANK_BRI ?? "",
  bankBriName: process.env.MANUAL_BANK_BRI_NAME ?? "",
  defaultMarkupMember: 5,
  defaultMarkupAgen: 3,
  defaultMarkupVip: 1.5,
  maintenanceMode: false,
};

export async function getAppSettings(): Promise<AppSettings> {
  const row = await prisma.appSetting.findUnique({ where: { key: SETTINGS_KEY } });
  const stored = (row?.value ?? {}) as Partial<AppSettings>;
  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function updateAppSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getAppSettings();
  const next: AppSettings = { ...current, ...patch };
  await prisma.appSetting.upsert({
    where: { key: SETTINGS_KEY },
    create: { key: SETTINGS_KEY, value: next },
    update: { value: next },
  });
  return next;
}

export async function getDepositMethods() {
  const settings = await getAppSettings();
  return DEPOSIT_METHODS.map((method) => {
    if (method.id === "MANUAL_BCA") {
      return {
        ...method,
        account: settings.bankBca || method.account || "",
        accountName: settings.bankBcaName || method.accountName || "",
      };
    }
    if (method.id === "MANUAL_BRI") {
      return {
        ...method,
        account: settings.bankBri || method.account || "",
        accountName: settings.bankBriName || method.accountName || "",
      };
    }
    return method;
  });
}

export function findDepositMethod(
  methodId: DepositMethod,
  methods: Awaited<ReturnType<typeof getDepositMethods>>
) {
  return methods.find((method) => method.id === methodId);
}


