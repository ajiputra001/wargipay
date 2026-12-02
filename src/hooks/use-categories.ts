"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/client-api";
import type { ProductCategoryDTO, ProductDTO } from "@/types/api";

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: () => api.get<ProductCategoryDTO[]>("/api/categories?available=1"),
    staleTime: 60_000,
  });
}

export function useProducts(params: {
  category?: string;
  operator?: string | null;
  brand?: string | null;
  family?: string | null;
  phone?: string;
  type?: string;
  search?: string;
  enabled?: boolean;
}) {
  const query = new URLSearchParams({ available: "1" });
  if (params.category) query.set("category", params.category);
  if (params.operator) query.set("operator", params.operator);
  if (params.brand) query.set("brand", params.brand);
  if (params.family) query.set("family", params.family);
  if (params.phone) query.set("phone", params.phone);
  if (params.type) query.set("type", params.type);
  if (params.search) query.set("search", params.search);

  return useQuery({
    queryKey: ["products", query.toString()],
    queryFn: () => api.get<ProductDTO[]>(`/api/products?${query.toString()}`),
    staleTime: 60_000,
    enabled: params.enabled ?? Boolean(params.category || params.type || params.search),
  });
}

export type ProductBrandDTO = { brand: string; total: number; inStock: number };

/** Daftar grup paket untuk kategori + operator (mis. Indosat → Freedom, Mini, …). */
export function useProductFamilies(params: {
  category?: string;
  operator?: string | null;
  enabled?: boolean;
}) {
  const search = new URLSearchParams({ available: "1" });
  if (params.category) search.set("category", params.category);
  if (params.operator) search.set("operator", params.operator);

  return useQuery({
    queryKey: ["product-families", search.toString()],
    queryFn: () => api.get<ProductFamilyDTO[]>(`/api/products/families?${search.toString()}`),
    staleTime: 60_000,
    enabled: params.enabled ?? Boolean(params.category),
  });
}

export type ProductFamilyDTO = {
  family: string;
  total: number;
  inStock: number;
  minPrice: number | null;
  maxPrice: number | null;
};

/** Daftar brand/game untuk kategori tertentu (mis. game). */
export function useProductBrands(params: { category?: string; enabled?: boolean }) {
  return useQuery({
    queryKey: ["product-brands", params.category],
    queryFn: () =>
      api.get<ProductBrandDTO[]>(
        `/api/products/brands?available=1&category=${encodeURIComponent(params.category ?? "")}`
      ),
    staleTime: 60_000,
    enabled: params.enabled ?? Boolean(params.category),
  });
}
