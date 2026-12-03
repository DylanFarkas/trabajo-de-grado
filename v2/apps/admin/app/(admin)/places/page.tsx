import { PlacesTable } from "@/app/(admin)/places/places-table";
import { QueryError } from "@/components/catalog/query-error";
import { PageHeader } from "@/components/layout/page-header";
import type { AdminPlaceRow } from "@rutas/contracts";

import { apiOrError } from "@/lib/api";

export default async function PlacesPage() {
  const { data: places, error } = await apiOrError<AdminPlaceRow[]>("/admin/places?kind=building");

  return (
    <>
      <PageHeader
        crumbs={[{ href: "/", label: "Inicio" }, { label: "Edificios" }]}
        title="Edificios"
        subtitle="Lista y fichas. Ahí se asignan las categorías."
      />
      <QueryError message={error} />
      <PlacesTable places={places ?? []} />
    </>
  );
}
