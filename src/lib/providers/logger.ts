import type { ProviderName } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type ProviderLogInput = {
  provider?: ProviderName;
  direction: "REQUEST" | "CALLBACK";
  endpoint: string;
  refId?: string;
  requestBody?: unknown;
  responseBody?: unknown;
  statusCode?: number;
  durationMs?: number;
  error?: string;
};

/**
 * Simpan jejak request/callback provider ke tabel ProviderLog.
 * Kegagalan logging tidak boleh menggagalkan transaksi.
 */
export async function logProvider(params: ProviderLogInput) {
  const provider = params.provider ?? "DIGIFLAZZ";
  try {
    await prisma.providerLog.create({
      data: {
        provider,
        direction: params.direction,
        endpoint: params.endpoint,
        refId: params.refId,
        requestBody: params.requestBody as never,
        responseBody: params.responseBody as never,
        statusCode: params.statusCode,
        durationMs: params.durationMs,
        error: params.error,
      },
    });
  } catch (error) {
    console.error(`[${provider}] failed to persist provider log`, error);
  }
}
