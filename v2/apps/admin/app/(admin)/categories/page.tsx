import Link from "next/link";

import { CategoriesTable } from "@/app/(admin)/categories/categories-table";
import { QueryError } from "@/components/catalog/query-error";
import { PageHeader } from "@/components/layout/page-header";
import { buttonClass } from "@/components/ui/button";
import type { AdminCategoryRow } from "@rutas/contracts";

import { apiOrError } from "@/lib/api";

export default async function CategoriesPage() {
  const { data: categories, error } = await apiOrError<AdminCategoryRow[]>("/admin/categories");

  return (
    <>
      <PageHeader
        crumbs={[{ href: "/", label: "Inicio" }, { label: "Categorías" }]}
        title="Categorías"
        subtitle="El orden de las filas es el que ve la app. Usa las flechas para mover."
      >
        <Link className={buttonClass("primary")} href="/categories/new">
          Nueva categoría
        </Link>
      </PageHeader>
      <QueryError message={error} />
      <CategoriesTable categories={categories ?? []} />
    </>
  );
}
