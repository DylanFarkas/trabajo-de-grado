import { notFound } from "next/navigation";

import { RouteForm } from "@/app/(admin)/routes/route-form";
import { QueryError } from "@/components/catalog/query-error";
import { PageHeader } from "@/components/layout/page-header";
import type { AdminPlaceRow, AdminRouteDetail } from "@rutas/contracts";

import { apiOrError, apiOrNull } from "@/lib/api";

export default async function RoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const routeId = Number(id);
  if (!Number.isFinite(routeId)) notFound();

  const [route, { data: places, error: placesError }] = await Promise.all([
    apiOrNull<AdminRouteDetail>(`/admin/routes/${routeId}`),
    apiOrError<AdminPlaceRow[]>("/admin/places?sort=name"),
  ]);

  if (!route) notFound();

  const stops = [...(route.route_stops ?? [])].sort((a, b) => a.position - b.position);

  return (
    <>
      <PageHeader
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/routes", label: "Rutas" },
          { label: route.name },
        ]}
        title={route.name}
        subtitle={route.published ? "Publicada. La app la muestra si tiene al menos dos sitios." : "Borrador. Aún no se muestra en la app."}
      />
      <QueryError message={placesError} />
      <RouteForm
        routeId={route.id}
        name={route.name}
        description={route.description ?? ""}
        imageUrl={route.image_url}
        published={route.published}
        stopIds={stops.map((stop) => stop.place_id)}
        places={places ?? []}
      />
    </>
  );
}
