import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Animated, { FadeInLeft, FadeInRight } from "react-native-reanimated";

import { Icon } from "@/components/Icon";
import { SnapSheet } from "@/components/SnapSheet";
import { Button } from "@/components/ui/Button";
import { Chip, EmptyState, StopTimeline } from "@/components/ui/parts";
import { PressableScale } from "@/components/ui/PressableScale";
import { SheetHeader } from "@/components/ui/SheetHeader";
import { CONTINUOUS } from "@/components/ui/Surface";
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

const LIST_THUMB = 68;

function RouteThumb({ uri, size }: { uri: string | null; size: number }) {
  return (
    <View
      className="items-center justify-center overflow-hidden bg-fill"
      style={{ width: size, height: size, borderRadius: 16, ...CONTINUOUS }}
    >
      {uri ? (
        <Image
          accessibilityIgnoresInvertColors
          contentFit="cover"
          source={{ uri }}
          style={{ width: size, height: size }}
          transition={180}
        />
      ) : (
        <Icon name="route" size={Math.round(size * 0.36)} colorClassName="accent-faint" />
      )}
    </View>
  );
}

/** Imagen grande del detalle: 16:9, recortada con esquinas suaves. */
function RouteHero({ uri }: { uri: string | null }) {
  return (
    <View className="w-full overflow-hidden bg-fill" style={{ aspectRatio: 16 / 9, borderRadius: 20, ...CONTINUOUS }}>
      {uri ? (
        <Image
          accessibilityIgnoresInvertColors
          contentFit="cover"
          source={{ uri }}
          style={{ width: "100%", height: "100%" }}
          transition={200}
        />
      ) : (
        <View className="flex-1 items-center justify-center">
          <Icon name="route" size={40} colorClassName="accent-faint" />
        </View>
      )}
    </View>
  );
}

function ListSkeleton() {
  return (
    <View accessibilityLabel="Cargando recorridos">
      {[0, 1, 2].map((key) => (
        <View key={key} className="mb-2.5 flex-row items-center bg-grouped p-2.5" style={{ borderRadius: 20, ...CONTINUOUS }}>
          <View className="bg-fill" style={{ width: LIST_THUMB, height: LIST_THUMB, borderRadius: 16 }} />
          <View className="ml-3 flex-1">
            <View className="h-3.5 w-3/5 rounded-full bg-fill" />
            <View className="mt-2.5 h-3 w-1/3 rounded-full bg-fill" />
          </View>
        </View>
      ))}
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
          />
        ) : (
          <SheetHeader
            title="Recorridos"
            subtitle="Rutas preparadas por la universidad"
            expanded={expanded}
            onToggle={toggle}
          />
        )
      }
    >
      {selected ? (
        <Animated.View key={`detail-${selected.id}`} entering={FadeInRight.duration(220)}>
          <RouteHero uri={selected.imageUrl} />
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
            label={selectedActive ? "Ver en el mapa" : "Iniciar recorrido"}
            icon={selectedActive ? "near-me" : "play-arrow"}
            variant={selectedActive ? "secondary" : "primary"}
            accessibilityLabel={
              selectedActive ? `Continuar recorrido ${selected.name}` : `Iniciar recorrido ${selected.name}`
            }
            onPress={() => onStart(selected)}
            className="mt-2"
          />
        </Animated.View>
      ) : loading && routes.length === 0 ? (
        <ListSkeleton />
      ) : routes.length === 0 ? (
        <EmptyState
          icon="route"
          title="Aún no hay recorridos"
          text="Cuando la universidad publique uno, aparecerá aquí."
        />
      ) : (
        <Animated.View key="list" entering={FadeInLeft.duration(220)}>
          {routes.map((route) => {
            const active = activeName === route.name;
            return (
              <PressableScale
                key={route.id}
                accessibilityRole="button"
                accessibilityLabel={`Ver recorrido ${route.name}${active ? ", en curso" : ""}`}
                onPress={() => setSelectedId(route.id)}
                scaleTo={0.98}
                className={`mb-2.5 flex-row items-center border-[1.5px] bg-grouped p-2.5 ${
                  active ? "border-ink" : "border-transparent"
                }`}
                style={{ borderRadius: 20, ...CONTINUOUS }}
              >
                <RouteThumb uri={route.imageUrl} size={LIST_THUMB} />
                <View className="ml-3 min-w-0 flex-1">
                  <Text className={`${T.bodyStrong} text-ink`} numberOfLines={2}>
                    {route.name}
                  </Text>
                  {active ? (
                    <Chip label="En curso" icon="near-me" tone="brand" className="mt-1.5 self-start" />
                  ) : (
                    <Text className={`${T.sub} mt-0.5 text-muted`}>{stopsLabel(route.stops.length)}</Text>
                  )}
                </View>
                <View className="ml-2 mr-1">
                  <Icon name="chevron-right" size={18} colorClassName="accent-faint" weight="semibold" />
                </View>
              </PressableScale>
            );
          })}
        </Animated.View>
      )}
    </SnapSheet>
  );
}
