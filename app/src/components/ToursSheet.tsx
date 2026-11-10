import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Image } from "expo-image";

import { Icon } from "@/components/Icon";
import { SnapSheet } from "@/components/SnapSheet";
import { Button } from "@/components/ui/Button";
import { Chip, EmptyState, StopTimeline } from "@/components/ui/parts";
import { PressableScale } from "@/components/ui/PressableScale";
import { SheetHeader } from "@/components/ui/SheetHeader";
import { T } from "@/components/ui/type";
import type { PresetRoute } from "@/places";

type ToursSheetProps = {
  bottomOffset: number;
  maxHeight: number;
  onHeight?: (height: number) => void;
  visible?: boolean;
  onExited?: () => void;
  routes: PresetRoute[];
  loading: boolean;
  activeName: string | null;
  stopName: (code: string) => string;
  onStart: (route: PresetRoute) => void;
};

const LIST_THUMB = 64;
const DETAIL_THUMB = 120;

function RouteThumb({ uri, size }: { uri: string | null; size: number }) {
  if (uri) {
    return (
      <View className="items-center justify-center overflow-hidden rounded-2xl bg-grouped" style={{ width: size, height: size }}>
        <Image
          accessibilityIgnoresInvertColors
          contentFit="contain"
          source={{ uri }}
          style={{ width: size, height: size }}
          transition={150}
        />
      </View>
    );
  }

  return (
    <View className="items-center justify-center rounded-2xl bg-grouped" style={{ width: size, height: size }}>
      <Icon name="route" size={Math.round(size * 0.36)} colorClassName="accent-faint" />
    </View>
  );
}

function stopsLabel(count: number) {
  return `${count} ${count === 1 ? "parada" : "paradas"}`;
}

export function ToursSheet({
  bottomOffset,
  maxHeight,
  onHeight,
  visible,
  onExited,
  routes,
  loading,
  activeName,
  stopName,
  onStart,
}: ToursSheetProps) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = routes.find((route) => route.id === selectedId) ?? null;
  const selectedActive = selected != null && activeName === selected.name;

  useEffect(() => {
    if (visible) setSelectedId(null);
  }, [visible]);

  return (
    <SnapSheet
      bottomOffset={bottomOffset}
      maxHeight={maxHeight}
      onHeight={onHeight}
      visible={visible}
      onExited={onExited}
      header={({ expanded, toggle }) =>
        selected ? (
          <SheetHeader
            size="context"
            title={selected.name}
            subtitle={`${stopsLabel(selected.stops.length)}${selectedActive ? " · En curso" : ""}`}
            onBack={() => setSelectedId(null)}
            backLabel="Volver a recorridos"
            expanded={expanded}
            onToggle={toggle}
            toggleLabel="recorrido"
          />
        ) : (
          <SheetHeader
            title="Recorridos"
            subtitle="Rutas preparadas por la universidad"
            expanded={expanded}
            onToggle={toggle}
            toggleLabel="recorridos"
          />
        )
      }
    >
      {selected ? (
        <View>
          <View className="items-center">
            <RouteThumb uri={selected.imageUrl} size={DETAIL_THUMB} />
          </View>
          {selected.description ? (
            <Text className={`${T.body} mt-4 text-ink-2`}>{selected.description}</Text>
          ) : null}

          <Text className={`${T.eyebrow} mb-3 mt-6 text-muted`}>Lugares del recorrido</Text>
          <StopTimeline
            stops={selected.stops.map((code, index) => ({
              key: `${code}-${index}`,
              badge: String(index + 1),
              name: stopName(code),
            }))}
          />

          <Button
            label={selectedActive ? "En curso" : "Iniciar recorrido"}
            icon={selectedActive ? "near-me" : "play-arrow"}
            variant={selectedActive ? "secondary" : "primary"}
            accessibilityLabel={
              selectedActive ? `Continuar recorrido ${selected.name}` : `Iniciar recorrido ${selected.name}`
            }
            onPress={() => onStart(selected)}
            className="mt-2"
          />
        </View>
      ) : loading && routes.length === 0 ? (
        <View className="items-center py-8">
          <ActivityIndicator size="small" colorClassName="accent-ink" />
          <Text className={`${T.sub} mt-2 text-muted`}>Cargando recorridos…</Text>
        </View>
      ) : routes.length === 0 ? (
        <EmptyState
          icon="route"
          title="Aún no hay recorridos"
          text="Cuando la universidad publique uno, aparecerá aquí."
        />
      ) : (
        <View>
          {routes.map((route) => {
            const active = activeName === route.name;
            return (
              <PressableScale
                key={route.id}
                accessibilityRole="button"
                accessibilityLabel={`Ver recorrido ${route.name}${active ? ", en curso" : ""}`}
                onPress={() => setSelectedId(route.id)}
                scaleTo={0.98}
                className={`mb-2.5 flex-row items-center rounded-[20px] border bg-surface p-2.5 ${
                  active ? "border-ink" : "border-hairline"
                }`}
              >
                <RouteThumb uri={route.imageUrl} size={LIST_THUMB} />
                <View className="ml-3 min-w-0 flex-1">
                  <Text className="text-[16px] font-bold leading-5.25 text-ink" numberOfLines={2}>
                    {route.name}
                  </Text>
                  {active ? (
                    <Chip label="En curso" icon="near-me" tone="brand" className="mt-1.5 self-start" />
                  ) : (
                    <Text className={`${T.sub} mt-0.5 text-muted`}>{stopsLabel(route.stops.length)}</Text>
                  )}
                </View>
                <View className="ml-2 mr-1">
                  <Icon name="chevron-right" size={22} colorClassName="accent-faint" />
                </View>
              </PressableScale>
            );
          })}
        </View>
      )}
    </SnapSheet>
  );
}
