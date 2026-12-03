import { RouteForm } from "@/app/(admin)/routes/route-form";
import { QueryError } from "@/components/catalog/query-error";
import { PageHeader } from "@/components/layout/page-header";
import type { AdminPlaceRow } from "@rutas/contracts";

import { apiOrError } from "@/lib/api";

export default async function NewRoutePage() {
  const { data: places, error } = await apiOrError<AdminPlaceRow[]>("/admin/places?sort=name");

  return (
    <>
      <PageHeader
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/routes", label: "Rutas" },
          { label: "Nueva" },
        ]}
        title="Nueva ruta"
        subtitle="Crea una nueva ruta personalizada."
      />
      <QueryError message={error} />
      <RouteForm name="" description="" imageUrl={null} published={false} stopIds={[]} places={places ?? []} />
    </>
  );
}
