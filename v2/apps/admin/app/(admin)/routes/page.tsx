import Link from "next/link";

import { RoutesTable } from "@/app/(admin)/routes/routes-table";
import { QueryError } from "@/components/catalog/query-error";
import { PageHeader } from "@/components/layout/page-header";
import { buttonClass } from "@/components/ui/button";
import type { AdminRouteRow } from "@rutas/contracts";

import { apiOrError } from "@/lib/api";

export default async function RoutesPage() {
  const { data: routes, error } = await apiOrError<AdminRouteRow[]>("/admin/routes");

  return (
    <>
      <PageHeader
        crumbs={[{ href: "/", label: "Inicio" }, { label: "Rutas" }]}
        title="Rutas"
        subtitle="Crea rutas personalizadas."
      >
        <Link className={buttonClass("primary")} href="/routes/new">
          Nueva ruta
        </Link>
      </PageHeader>
      <QueryError message={error} />
      <RoutesTable
        routes={(routes ?? []).map((route) => ({
          id: route.id,
          name: route.name,
          imageUrl: route.image_url,
          published: route.published,
          stops: Array.isArray(route.route_stops) ? route.route_stops.length : 0,
        }))}
      />
    </>
  );
}
