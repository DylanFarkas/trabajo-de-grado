import { ClosureCreateForm } from "@/app/(admin)/closures/closure-create-form";
import type { BusySegment } from "@/app/(admin)/closures/closure-map";
import { QueryError } from "@/components/catalog/query-error";
import { PageHeader } from "@/components/layout/page-header";
import type { BusyClosureRow } from "@rutas/contracts";

import { apiOrError } from "@/lib/api";

export default async function NewClosurePage() {
  const { data, error } = await apiOrError<BusyClosureRow[]>("/admin/closures/busy");

  const busy: BusySegment[] = (data ?? []).flatMap((row) =>
    row.closure_segments.map((segment) => ({
      key: segment.segment_key,
      closureId: row.id,
      status: row.status,
    })),
  );

  return (
    <>
      <PageHeader
        crumbs={[
          { href: "/", label: "Inicio" },
          { href: "/closures", label: "Vías cerradas" },
          { label: "Nuevo" },
        ]}
        title="Cerrar tramos"
        subtitle="Un cierre de la universidad: no necesita votos y bloquea las rutas de inmediato."
      />
      <QueryError message={error} />
      <ClosureCreateForm busy={busy} />
    </>
  );
}
