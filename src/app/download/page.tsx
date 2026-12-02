import Image from "next/image";
import Link from "next/link";

export const metadata = {
  title: "Unduh Aplikasi Wargipay",
};

export default function DownloadPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-700 to-sky-500 p-6">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-2xl">
        <Image src="/logo-wargipay.png" alt="Wargipay" width={160} height={40}
            className="mx-auto h-10 w-auto object-contain" />
        <h1 className="mt-4 text-xl font-extrabold text-slate-900">
          Wargipay kini jadi aplikasi mobile
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-slate-500">
          Halaman web member sudah dinonaktifkan. Unduh aplikasi Android di bawah ini, lalu
          login dengan nomor WhatsApp dan password yang sama.
        </p>

        <a
          href="/wargipay.apk"
          download
          className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-blue-700 text-sm font-extrabold text-white transition hover:bg-blue-800"
        >
          ⬇ Unduh APK Android (22 MB)
        </a>

        <div className="mt-5 rounded-2xl bg-slate-50 p-4 text-left">
          <p className="text-[11px] font-bold text-slate-700">Cara install:</p>
          <ol className="mt-2 list-decimal space-y-1 pl-4 text-[11px] leading-relaxed text-slate-500">
            <li>Unduh APK dari perangkat Android (atau kirim file APK ke HP).</li>
            <li>Buka file APK → izinkan &quot;install dari sumber tidak dikenal&quot; bila diminta.</li>
            <li>Buka aplikasi → menu Akun → pastikan alamat server benar.</li>
            <li>Login dengan nomor WhatsApp &amp; password Anda.</li>
          </ol>
        </div>

        <Link href="/login" className="mt-5 inline-block text-[11px] font-bold text-blue-700 underline">
          Login Panel Admin (web)
        </Link>
      </div>
    </main>
  );
}
