"use client";

import { useState } from "react";
import { LayoutGrid, Search, X } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Input } from "@/components/ui/input";
import { MemberEmptyState } from "@/components/member/member-empty-state";
import { ServiceGrid } from "@/components/member/service-grid";
import { useCategories } from "@/hooks/use-categories";
import { getMemberService } from "@/lib/member-catalog";

const sections = [
  { type: "PRABAYAR", title: "Prabayar", description: "Isi ulang pulsa, kuota, dan produk digital." },
  { type: "PASCABAYAR", title: "Pascabayar", description: "Cek tagihan sebelum membayar." },
] as const;

export function ServiceCatalogView() {
  const categories = useCategories();
  const [search, setSearch] = useState("");
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = (categories.data ?? []).filter((category) => {
    const label = `${category.name} ${category.slug} ${getMemberService(category).description}`.toLowerCase().replace(/-/g, " ");
    return words.every((word) => label.includes(word.replace(/-/g, " ")));
  });

  return (
    <>
      <PageHeader title="Jelajah Layanan" backHref="/dashboard" />
      <main className="member-main">
        <section className="rounded-2xl border bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-800"><LayoutGrid className="size-5" aria-hidden="true" /></span>
            <div className="min-w-0">
              <h2 className="text-lg font-bold tracking-tight">Layanan apa yang kamu cari?</h2>
              <p className="mt-1 text-sm text-slate-600">Pilih dari kategori yang saat ini punya produk tersedia.</p>
            </div>
          </div>
          <Input
            type="search"
            aria-label="Cari kategori layanan"
            placeholder="Cari pulsa, kuota, atau layanan lain"
            value={search}
            maxLength={60}
            onChange={(event) => setSearch(event.target.value)}
            leadingIcon={<Search className="size-4" aria-hidden="true" />}
            trailingIcon={search ? <button type="button" className="focus-ring rounded p-1" onClick={() => setSearch("")} aria-label="Hapus pencarian"><X className="size-4" /></button> : undefined}
            className="mt-4 h-11 bg-slate-50 [&::-webkit-search-cancel-button]:hidden"
          />
        </section>

        {categories.isLoading ? <ServiceGrid loading /> : categories.isError && !categories.data ? (
          <MemberEmptyState title="Katalog belum dapat dimuat" description="Periksa koneksi, lalu coba muat ulang katalog." busy={categories.isFetching} retry={() => void categories.refetch()} />
        ) : filtered.length === 0 ? (
          <MemberEmptyState
            title={words.length ? "Kategori tidak ditemukan" : "Belum ada layanan tersedia"}
            description={words.length ? "Coba nama kategori atau kata kunci lain." : "Cek kembali nanti untuk melihat layanan yang tersedia."}
          />
        ) : sections.map((section) => {
          const items = filtered.filter((category) => category.type === section.type);
          if (!items.length) return null;
          return (
            <section key={section.type} className="space-y-3" aria-label={section.title}>
              <div>
                <h2 className="text-lg font-bold tracking-tight">{section.title}</h2>
                <p className="text-sm text-slate-600">{section.description}</p>
              </div>
              <ServiceGrid categories={items} />
            </section>
          );
        })}
      </main>
    </>
  );
}
