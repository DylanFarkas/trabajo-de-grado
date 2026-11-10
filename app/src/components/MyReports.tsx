import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";

import {
  CLOSURE_STATUS_LABEL,
  categoryLabel,
  effectiveStatus,
  fetchMyReports,
  type ClosureStatus,
  type MyReport,
} from "@/closures";
import { Icon } from "@/components/Icon";
import { IconButton, type IconName } from "@/components/ui/Button";
import { Chip, EmptyState, Notice, SectionHeader, StatTile } from "@/components/ui/parts";
import { T } from "@/components/ui/type";
import { formatDate } from "@/contributions";

type Group = "pending" | "active" | "done";

const GROUP_OF: Record<ClosureStatus, Group> = {
  candidate: "pending",
  provisional: "pending",
  confirmed: "active",
  expired: "done",
  reopened: "done",
  rejected: "done",
};

const GROUPS: { id: Group; plural: string }[] = [
  { id: "pending", plural: "Por confirmar" },
  { id: "active", plural: "Activos" },
  { id: "done", plural: "Terminados" },
];

const BADGE: Record<ClosureStatus, { icon: IconName; tone: "neutral" | "warning" | "danger" | "success" }> = {
  candidate: { icon: "schedule", tone: "neutral" },
  provisional: { icon: "my-location", tone: "warning" },
  confirmed: { icon: "block", tone: "danger" },
  expired: { icon: "timer-off", tone: "neutral" },
  reopened: { icon: "check-circle", tone: "success" },
  rejected: { icon: "cancel", tone: "danger" },
};

function ReportCard({ item }: { item: MyReport }) {
  const status = effectiveStatus(item);
  const badge = BADGE[status];
  return (
    <View className="mb-3 rounded-3xl border border-hairline bg-surface p-4">
      <View className="flex-row items-center">
        <View className="size-8 items-center justify-center rounded-xl bg-brand-wash">
          <Icon name="block" size={16} colorClassName="accent-brand" />
        </View>
        <Text className="ml-2.5 min-w-0 flex-1 pr-2 text-[14px] font-bold text-ink" numberOfLines={1}>
          {categoryLabel(item.category)} · {item.segmentCount === 1 ? "1 tramo" : `${item.segmentCount} tramos`}
        </Text>
        <Chip label={CLOSURE_STATUS_LABEL[status]} icon={badge.icon} tone={badge.tone} />
      </View>

      <Text className={`${T.body} mt-3 text-ink-2`} numberOfLines={4}>
        {item.description}
      </Text>

      {status === "rejected" && item.reviewNote ? (
        <Notice tone="danger" title="Nota del administrador" text={item.reviewNote} className="mt-3" />
      ) : null}

      <Text className={`${T.caption} mt-3 text-muted`}>
        {formatDate(item.createdAt)}
        {item.onSite ? " · reportado en el sitio" : " · reportado a distancia"}
        {GROUP_OF[status] !== "done" ? ` · ${item.confirmScore} a favor, ${item.denyScore} en contra` : ""}
      </Text>
    </View>
  );
}

export function MyReports({ userId }: { userId: string }) {
  const [items, setItems] = useState<MyReport[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Group | null>(null);
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchMyReports(userId)
      .then((reports) => {
        if (cancelled) return;
        setItems(reports);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setError(caught instanceof Error ? caught.message : "No se pudieron cargar tus reportes.");
        setItems((current) => current ?? []);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, reloads]);

  const counts = GROUPS.reduce(
    (acc, group) => ({
      ...acc,
      [group.id]: (items ?? []).filter((item) => GROUP_OF[effectiveStatus(item)] === group.id).length,
    }),
    {} as Record<Group, number>,
  );
  const visible = (items ?? []).filter((item) => !filter || GROUP_OF[effectiveStatus(item)] === filter);

  return (
    <View>
      <SectionHeader
        title="Mis reportes"
        action={
          items && items.length > 0 ? (
            <IconButton
              icon="refresh"
              size="sm"
              accessibilityLabel="Actualizar reportes"
              onPress={() => setReloads((count) => count + 1)}
            />
          ) : null
        }
      />

      {items === null ? (
        <View className="items-center py-10">
          <ActivityIndicator size="small" colorClassName="accent-ink" />
        </View>
      ) : items.length === 0 ? (
        <EmptyState
          icon="block"
          iconClassName="accent-brand"
          title="Aún no has reportado vías"
          text="Si encuentras un camino cerrado, elige «Vía cerrada» arriba y marca el tramo en el mapa."
        />
      ) : (
        <>
          <View className="mb-4 flex-row">
            {GROUPS.map((group, index) => (
              <StatTile
                key={group.id}
                count={counts[group.id]}
                label={group.plural}
                active={filter === group.id}
                onPress={() => setFilter(filter === group.id ? null : group.id)}
                className={index > 0 ? "ml-2" : ""}
              />
            ))}
          </View>

          {visible.length === 0 ? (
            <Text className={`${T.sub} py-6 text-center text-muted`}>
              No tienes reportes {filter ? GROUPS.find((g) => g.id === filter)?.plural.toLowerCase() : ""}.
            </Text>
          ) : (
            visible.map((item) => <ReportCard key={item.id} item={item} />)
          )}
        </>
      )}

      {error ? <Notice tone="danger" text={error} className="mt-2" /> : null}
    </View>
  );
}
