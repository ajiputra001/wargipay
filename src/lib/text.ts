/**
 * Utilitas teks: membersihkan deskripsi produk yang dikirim provider dalam
 * bentuk HTML (VIP Reseller mengirim `<p style=…><span …>` dan `<ul><li>`).
 * Disimpan sebagai teks biasa agar aplikasi & panel web tidak menampilkan tag.
 */
export function htmlToText(input?: string | null, maxLength = 600): string | null {
  if (input === null || input === undefined) return null;
  let text = String(input).replace(/\r\n?/g, "\n");

  text = text
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*\/\s*(p|div|li|ul|ol|tr|h[1-6])\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/gi, "'")
    // Non-breaking space & mojibake UTF-8 yang sering dikirim provider.
    .replace(/\u00c2\u00a0/g, " ")
    .replace(/\u00a0/g, " ")
    .replace(/\u00e2\u0080\u0099/g, "'")
    .replace(/\u00e2\u0080\u009c/g, '"')
    .replace(/\u00e2\u0080\u009d/g, '"')
    .replace(/\u00e2\u0080\u0093/g, "-")
    .replace(/\u00e2\u0080\u0094/g, "-")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();

  if (!text) return null;
  if (text.length > maxLength) {
    text = `${text.slice(0, maxLength - 1).trimEnd()}…`;
  }
  return text;
}
