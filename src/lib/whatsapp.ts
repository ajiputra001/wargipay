import { prisma } from "@/lib/prisma";
import { getAppSettings } from "@/lib/settings";
import { formatIDR } from "@/lib/utils";

type WhatsAppPayload = {
  userId?: string | null;
  phone: string;
  template: string;
  message: string;
};

/**
 * Outbound WhatsApp hook. Persists every notification attempt so admins can
 * audit delivery even when the external gateway is not configured.
 */
export async function sendWhatsApp({ userId, phone, template, message }: WhatsAppPayload) {
  const log = await prisma.notificationLog.create({
    data: {
      userId: userId ?? null,
      phone,
      template,
      message,
      status: "PENDING",
    },
  });

  try {
    const settings = await getAppSettings();
    const url = settings.whatsappGatewayUrl || process.env.WHATSAPP_GATEWAY_URL;
    const token = process.env.WHATSAPP_GATEWAY_TOKEN;
    const sender = settings.whatsappSender || process.env.WHATSAPP_GATEWAY_SENDER;

    if (!url) {
      await prisma.notificationLog.update({
        where: { id: log.id },
        data: {
          status: "SKIPPED",
          response: "Gateway WhatsApp belum dikonfigurasi.",
        },
      });
      return { sent: false, reason: "not-configured" };
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        sender: sender || undefined,
        target: phone,
        number: phone,
        message,
      }),
      signal: controller.signal,
    }).finally(() => clearTimeout(timeout));

    const responseText = (await response.text()).slice(0, 1000);
    await prisma.notificationLog.update({
      where: { id: log.id },
      data: {
        status: response.ok ? "SENT" : "FAILED",
        response: responseText,
      },
    });
    return { sent: response.ok, reason: response.statusText };
  } catch (error) {
    await prisma.notificationLog.update({
      where: { id: log.id },
      data: {
        status: "FAILED",
        response: error instanceof Error ? error.message : "Unknown error",
      },
    });
    return { sent: false, reason: "error" };
  }
}

export function depositSuccessMessage(params: {
  name: string;
  refId: string;
  amount: number;
  balance: number;
  method: string;
}) {
  return [
    `Halo ${params.name} 👋`,
    "",
    `✅ *DEPOSIT BERHASIL*`,
    `Ref: ${params.refId}`,
    `Metode: ${params.method}`,
    `Nominal: ${formatIDR(params.amount)}`,
    `Saldo Wargipay: ${formatIDR(params.balance)}`,
    "",
    "Terima kasih telah menggunakan Wargipay.",
  ].join("\n");
}

export function transactionSuccessMessage(params: {
  name: string;
  refId: string;
  productName: string;
  customerNo: string;
  price: number;
  sn?: string | null;
}) {
  return [
    `Halo ${params.name} 👋`,
    "",
    `✅ *TRANSAKSI BERHASIL*`,
    `Ref: ${params.refId}`,
    `Produk: ${params.productName}`,
    `Tujuan: ${params.customerNo}`,
    `Total: ${formatIDR(params.price)}`,
    ...(params.sn ? [`SN/Token: ${params.sn}`] : []),
    "",
    "Terima kasih telah menggunakan Wargipay.",
  ].join("\n");
}

export function transactionFailedMessage(params: {
  name: string;
  refId: string;
  productName: string;
  price: number;
  reason?: string | null;
}) {
  return [
    `Halo ${params.name} 😔`,
    "",
    `❌ *TRANSAKSI GAGAL*`,
    `Ref: ${params.refId}`,
    `Produk: ${params.productName}`,
    `Nominal: ${formatIDR(params.price)}`,
    ...(params.reason ? [`Alasan: ${params.reason}`] : []),
    "",
    "Dana telah dikembalikan otomatis ke saldo Wargipay Anda.",
  ].join("\n");
}
