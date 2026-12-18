import type { Metadata } from "next";
import { Suspense } from "react";
import { CategoryPage } from "@/components/sections/category-page";
import { getCategory } from "@/lib/categories";

const category = getCategory("intermediate");
export const metadata: Metadata = { title: category.title, description: category.summary };

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Suspense fallback={<p className="px-4 py-16 text-center text-muted">Loading tutors…</p>}><CategoryPage category={category} searchParams={searchParams} /></Suspense>;
}
