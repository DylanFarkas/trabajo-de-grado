import { EspaciosTable } from "@/app/(admin)/espacios/espacios-table";
import { QueryError } from "@/components/catalog/query-error";
import { PageHeader } from "@/components/layout/page-header";
import type { AdminPlaceRow } from "@rutas/contracts";

import { apiOrError } from "@/lib/api";

export default async function EspaciosPage() {
  const { data: spaces, error } = await apiOrError<AdminPlaceRow[]>("/admin/places?kind=space");

  return (
    <>
      <PageHeader
        crumbs={[{ href: "/", label: "Inicio" }, { label: "Espacios" }]}
        title="Espacios"
        subtitle="Nombre, descripción y categorías. El punto se define en el mapa, no desde aquí."
      />
      <QueryError message={error} />
      <EspaciosTable spaces={spaces ?? []} />
    </>
  );
}
