import { PageHeader } from "@/components/page-header";
import { MemberEmptyState } from "@/components/member/member-empty-state";

export default function ServiceNotFound() {
  return (
    <>
      <PageHeader title="Jelajah Layanan" backHref="/layanan" />
      <main className="member-main">
        <MemberEmptyState title="Layanan tidak ditemukan" description="Alamatnya mungkin berubah atau layanannya sudah tidak aktif." link={{ href: "/layanan", label: "Lihat layanan tersedia" }} />
      </main>
    </>
  );
}
