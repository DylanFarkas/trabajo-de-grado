import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Text, View } from "react-native";

import { ContributionComposer } from "@/components/ContributionComposer";
import { Icon } from "@/components/Icon";
import { Button, IconButton, type IconName } from "@/components/ui/Button";
import { Chip, EmptyState, Notice, SectionHeader, StatTile } from "@/components/ui/parts";
import { T } from "@/components/ui/type";
import {
  deleteMyInfo,
  fetchMyContributions,
  formatDate,
  updateMyInfo,
  type ContributionStatus,
  type MyContribution,
} from "@/contributions";

const STATUS: Record<
  ContributionStatus,
  { label: string; plural: string; icon: IconName; tone: "warning" | "success" | "danger" }
> = {
  pending: { label: "En revisión", plural: "En revisión", icon: "schedule", tone: "warning" },
  approved: { label: "Publicado", plural: "Publicados", icon: "check-circle", tone: "success" },
  rejected: { label: "Rechazado", plural: "Rechazados", icon: "cancel", tone: "danger" },
};

const ORDER: ContributionStatus[] = ["pending", "approved", "rejected"];

function ContributionCard({
  item,
  onEdit,
  onDelete,
}: {
  item: MyContribution;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const meta = STATUS[item.status];
  return (
    <View className="mb-3 rounded-3xl border border-hairline bg-surface p-4">
      <View className="flex-row items-center">
        <View className="size-8 items-center justify-center rounded-xl bg-grouped">
          <Icon name="place" size={16} colorClassName="accent-ink" />
        </View>
        <Text className="ml-2.5 min-w-0 flex-1 pr-2 text-[14px] font-bold text-ink" numberOfLines={1}>
          {item.placeName}
        </Text>
        <View className="items-end">
          <Chip label={meta.label} icon={meta.icon} tone={meta.tone} />
          {item.status === "approved" && !item.active ? (
            <Text className={`${T.caption} mt-1 text-muted`}>Oculto en el mapa</Text>
          ) : null}
        </View>
      </View>

      <Text className={`${T.body} mt-3 text-ink`} numberOfLines={5}>
        {item.body}
      </Text>

      {item.status === "rejected" && item.reviewNote ? (
        <Notice tone="danger" title="Motivo del rechazo" text={item.reviewNote} className="mt-3" />
      ) : null}

      <View className="mt-3 flex-row items-center">
        <Text className={`${T.caption} flex-1 text-muted`}>{formatDate(item.createdAt)}</Text>
        {item.status === "pending" ? (
          <Button
            label="Editar"
            icon="edit"
            size="sm"
            variant="secondary"
            accessibilityLabel="Editar aporte"
            onPress={onEdit}
          />
        ) : null}
        <IconButton
          icon="delete-outline"
          size="sm"
          accessibilityLabel="Eliminar aporte"
          onPress={onDelete}
          className="ml-2"
        />
      </View>
    </View>
  );
}

export function MyContributions({ userId }: { userId: string }) {
  const [items, setItems] = useState<MyContribution[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ContributionStatus | null>(null);
  const [editing, setEditing] = useState<MyContribution | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setItems(await fetchMyContributions(userId));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudieron cargar tus aportes.");
      setItems((current) => current ?? []);
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const confirmDelete = (item: MyContribution) => {
    const message =
      item.status === "approved"
        ? `Tu aporte sobre ${item.placeName} está publicado. Si lo eliminas, dejará de verse en la app.`
        : `Se borrará tu aporte sobre ${item.placeName}.`;
    Alert.alert("Eliminar aporte", message, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: () => {
          void deleteMyInfo(item.id)
            .then(load)
            .catch((caught: unknown) =>
              setError(caught instanceof Error ? caught.message : "No se pudo eliminar."),
            );
        },
      },
    ]);
  };

  const counts = ORDER.reduce(
    (acc, status) => ({ ...acc, [status]: (items ?? []).filter((item) => item.status === status).length }),
    {} as Record<ContributionStatus, number>,
  );
  const visible = (items ?? []).filter((item) => !filter || item.status === filter);

  return (
    <View>
      <SectionHeader
        title="Mis aportes"
        action={
          items && items.length > 0 ? (
            <IconButton
              icon="refresh"
              size="sm"
              accessibilityLabel="Actualizar"
              onPress={() => {
                void load();
              }}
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
          icon="edit-note"
          title="Aún no has aportado"
          text="Toca un lugar en el mapa, elige “Detalles” y cuéntale a la comunidad qué hay ahí."
        />
      ) : (
        <>
          <View className="mb-4 flex-row">
            {ORDER.map((status, index) => (
              <StatTile
                key={status}
                count={counts[status]}
                label={STATUS[status].plural}
                active={filter === status}
                onPress={() => setFilter(filter === status ? null : status)}
                className={index > 0 ? "ml-2" : ""}
              />
            ))}
          </View>

          {visible.length === 0 ? (
            <Text className={`${T.sub} py-6 text-center text-muted`}>
              No tienes aportes {filter ? STATUS[filter].plural.toLowerCase() : ""}.
            </Text>
          ) : (
            visible.map((item) => (
              <ContributionCard
                key={item.id}
                item={item}
                onEdit={() => setEditing(item)}
                onDelete={() => confirmDelete(item)}
              />
            ))
          )}
        </>
      )}

      {error ? <Notice tone="danger" text={error} className="mt-2" /> : null}

      {editing ? (
        <ContributionComposer
          key={editing.id}
          visible
          placeName={editing.placeName}
          initialBody={editing.body}
          onClose={() => setEditing(null)}
          onSubmit={async (body) => {
            await updateMyInfo(editing.id, body);
            await load();
          }}
        />
      ) : null}
    </View>
  );
}
