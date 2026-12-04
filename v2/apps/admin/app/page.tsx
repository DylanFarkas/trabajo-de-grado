import type { AdminStats } from "@rutas/contracts";

import { LoginForm } from "@/components/auth/login-form";
import { NavCard } from "@/components/catalog/nav-card";
import { PageHeader } from "@/components/layout/page-header";
import { Shell } from "@/components/layout/shell";
import { api } from "@/lib/api";
import { getSessionProfile } from "@/lib/auth";

export default async function Home() {
  const profile = await getSessionProfile();
  let pending = 0;
  let disputed = 0;
  if (profile?.role === "admin") {
    const stats = await api<AdminStats>("/admin/stats");
    pending = stats.pending_contributions;
    disputed = stats.disputed_closures;
  }

  return (
    <Shell>
      {!profile ? (
        <section className="max-w-md">
          <PageHeader
            crumbs={[{ label: "Inicio" }]}
            title="Entrar al panel"
            subtitle="Entra con tu correo y contraseña. Solo una cuenta con rol admin puede editar el catálogo."
          />
          <div className="mt-6">
            <LoginForm />
          </div>
        </section>
      ) : profile.role !== "admin" ? (
        <section className="max-w-lg">
          <PageHeader
            crumbs={[{ label: "Inicio" }]}
            title="Esta cuenta no es admin"
            subtitle={`Entraste como ${profile.email}. El rol se asigna con el CLI del API, no desde este panel.`}
          />
          <pre className="mt-6 overflow-x-auto rounded-lg bg-zinc-900 p-4 text-sm text-zinc-100 dark:bg-black dark:ring-1 dark:ring-zinc-800">{`cd v2
pnpm --filter @rutas/api user:role --email ${profile.email ?? ""} --role admin`}</pre>
        </section>
      ) : (
        <section>
          <PageHeader
            crumbs={[{ label: "Inicio" }]}
            title={`Hola${profile.full_name ? `, ${profile.full_name}` : ""}`}
            subtitle="Edita fichas de edificios y espacios, información, categorías y rutas."
          />
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <NavCard href="/places" title="Edificios" description="Lista y fichas. Ahí se asignan las categorías." />
            <NavCard href="/espacios" title="Espacios" description="Parqueaderos, baños y canchas. El punto se define en el mapa." />
            <NavCard
              href="/contributions"
              title="Información"
              description={
                pending > 0
                  ? `${pending} ${pending === 1 ? "aporte pendiente" : "aportes pendientes"} de revisar.`
                  : "Aportes de usuarios y textos de los espacios."
              }
            />
            <NavCard href="/categories" title="Categorías" description="Lista y fichas. Se asignan en cada edificio." />
            <NavCard href="/routes" title="Rutas" description="Crea rutas personalizadas." />
            <NavCard
              href="/closures"
              title="Vías cerradas"
              description={
                disputed > 0
                  ? `${disputed} ${disputed === 1 ? "cierre tiene" : "cierres tienen"} votos de que ya está abierta.`
                  : "La comunidad valida los reportes. Cierra tramos desde el mapa."
              }
            />
          </div>
        </section>
      )}
    </Shell>
  );
}
