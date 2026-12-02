"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ChevronLeft, ChevronRight, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/client-api";

type Banner = { id: string; title: string; subtitle: string | null; badge: string | null; imageUrl: string | null; linkUrl: string | null };

function safeBannerUrl(value: string | null) {
  if (!value) return null;
  const url = value.trim();
  if (url.startsWith("/") && !url.startsWith("//") && !/[\\\u0000-\u0020]/.test(url)) return url;
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

export function BannerCarousel() {
  const [position, setPosition] = useState(0);
  const banners = useQuery({ queryKey: ["member-banners"], queryFn: () => api.get<Banner[]>("/api/banners"), staleTime: 60_000 });
  const items = banners.data ?? [];
  if (!items.length) return null;

  const index = position % items.length;
  const banner = items[index];
  const image = safeBannerUrl(banner.imageUrl);
  const link = safeBannerUrl(banner.linkUrl);

  return (
    <section className="space-y-3" aria-labelledby="member-banners">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="member-banners" className="text-lg font-bold tracking-tight">Pengumuman & promo</h2>
        {items.length > 1 ? (
          <div className="flex items-center gap-2 text-xs font-semibold tabular-nums text-slate-600">
            <Button type="button" variant="outline" size="icon" onClick={() => setPosition((index - 1 + items.length) % items.length)} aria-label="Banner sebelumnya"><ChevronLeft aria-hidden="true" /></Button>
            {index + 1} / {items.length}
            <Button type="button" variant="outline" size="icon" onClick={() => setPosition((index + 1) % items.length)} aria-label="Banner berikutnya"><ChevronRight aria-hidden="true" /></Button>
          </div>
        ) : null}
      </div>
      <div className="flex flex-col gap-4 rounded-2xl border bg-white p-4 sm:flex-row sm:items-center" aria-live="polite">
        {image ? (
          // Banner URLs are configured by the admin and can be on different hosts.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-[2/1] w-full rounded-xl border bg-slate-50 object-contain sm:w-40" />
        ) : <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-indigo-100 text-indigo-800"><Megaphone className="size-5" aria-hidden="true" /></span>}
        <div className="min-w-0 flex-1">
          {banner.badge ? <p className="break-words text-xs font-semibold text-indigo-800">{banner.badge}</p> : null}
          <h3 className="break-words text-base font-bold">{banner.title}</h3>
          {banner.subtitle ? <p className="mt-1 break-words text-sm text-slate-600">{banner.subtitle}</p> : null}
        </div>
        {link ? <Button asChild variant="outline" className="self-start sm:self-auto"><a href={link} target={link.startsWith("/") ? undefined : "_blank"} rel="noreferrer">Lihat detail <ArrowUpRight aria-hidden="true" /></a></Button> : null}
      </div>
    </section>
  );
}
