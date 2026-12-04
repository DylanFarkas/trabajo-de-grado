import { notFound } from "next/navigation";

import { CategoryForm } from "@/app/(admin)/categories/category-form";
import { PageHeader } from "@/components/layout/page-header";
import { toneLabel } from "@/lib/catalog";
import type { AdminCategoryDetail } from "@rutas/contracts";

import { apiOrNull } from "@/lib/api";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await apiOrNull<AdminCategoryDetail>(`/admin/categories/${encodeURIComponent(id)}`);
  if (!detail) notFound();
  const { category, places } = detail;

  return (
    <>
      <PageHeader
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/categories", label: "Categorías" },
          { label: category.id },
        ]}
        title={category.name}
        subtitle={`${category.id} · ${toneLabel(category.tone)}`}
      />
      <CategoryForm category={category} places={places ?? []} />
    </>
  );
}
