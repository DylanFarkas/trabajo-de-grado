import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { Icon } from "@/components/Icon";
import { SnapSheet } from "@/components/SnapSheet";
import { Button, IconButton, type IconName } from "@/components/ui/Button";
import { Notice, SegmentedControl, StopTimeline, type SegmentOption } from "@/components/ui/parts";
import { PressableScale } from "@/components/ui/PressableScale";
import { SheetHeader } from "@/components/ui/SheetHeader";
import { CONTINUOUS } from "@/components/ui/Surface";
import { NUMERIC, T } from "@/components/ui/type";
import { hapticSuccess, hapticWarning } from "@/haptics";
import type { WalkCost } from "@/routing/graph";
import type { StreetProfile } from "@/routing/openRouteService";

export type RouteSlot = "origin" | "destination";

type RouteSheetProps = {
  bottomOffset: number;
  maxHeight: number;
  onHeight?: (height: number) => void;
  searchSlot: RouteSlot | null;
  onPickSlot: (slot: RouteSlot) => void;
  originName: string | null;
  destinationName: string | null;
  onClearSlot: (slot: RouteSlot) => void;
  onSwap: () => void;
  onClose: () => void;
  distanceLabel: string | null;
  durationLabel: string | null;
  routeMeta: string | null;
  streetSourceLabel?: string | null;
  error: string | null;
  routing?: boolean;
  locating?: boolean;
  onUseMyLocation?: () => void;
  /** Lleva el foco al buscador de arriba. */
  onSearchPlace?: () => void;
  streetProfile?: StreetProfile;
  onStreetProfileChange?: (profile: StreetProfile) => void;
  nightChoiceOpen?: boolean;
  onChooseWalkCost?: (cost: WalkCost) => void;
  presetName?: string | null;
  presetStops?: { letter: string; name: string }[] | null;
  pendingPresetName?: string | null;
  /** Aviso de vías cerradas: la ruta las evita, cruza una reportada o el destino quedó aislado. */
  closureNotice?: RouteClosureNotice | null;
  visible?: boolean;
  onExited?: () => void;
};

export type RouteClosureNotice = {
  tone: "info" | "warning" | "danger";
  text: string;
  actionLabel?: string;
  onAction?: () => void;
};

const NOTICE_TONE = { info: "neutral", warning: "warning", danger: "danger" } as const;

const MODES: SegmentOption<StreetProfile>[] = [
  { id: "foot-walking", label: "A pie", icon: "directions-walk" },
  { id: "cycling-regular", label: "Bici", icon: "directions-bike", accessibilityLabel: "En bici" },
  { id: "driving-car", label: "Carro", icon: "directions-car", accessibilityLabel: "En carro" },
  { id: "driving-motorcycle", label: "Moto", icon: "two-wheeler", accessibilityLabel: "En moto" },
];

const NIGHT_OPTIONS: { id: WalkCost; title: string; detail: string; icon: "directions-walk" | "lightbulb" }[] = [
  {
    id: "short",
    title: "La más corta",
    detail: "Menos metros, aunque pase por tramos oscuros",
    icon: "directions-walk",
  },
  {
    id: "lit",
    title: "La más iluminada",
    detail: "Evita lo que no está bajo un poste, aunque sea más larga",
    icon: "lightbulb",
  },
];

function SlotMarker({ slot }: { slot: RouteSlot }) {
  return slot === "origin" ? (
    <View className="size-3 rounded-full border-[2.5px] border-ink" />
  ) : (
    <View className="size-3 rounded-full bg-brand" />
  );
}

/** Línea de contexto bajo la pregunta: el otro extremo de la ruta. */
function ContextLine({ slot, text }: { slot: RouteSlot; text: string }) {
  return (
    <View className="flex-row items-center">
      <SlotMarker slot={slot} />
      <Text className={`${T.sub} ml-2 min-w-0 flex-1 text-muted`} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

function ChoiceRow({
  icon,
  title,
  detail,
  onPress,
  loading = false,
  highlight = false,
  divider = false,
  accessibilityLabel,
}: {
  icon: IconName;
  title: string;
  detail: string;
  onPress: () => void;
  loading?: boolean;
  highlight?: boolean;
  divider?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={detail}
      accessibilityState={{ busy: loading }}
      disabled={loading}
      haptic="tap"
      scaleTo={0.98}
      onPress={onPress}
      className="flex-row items-center pl-3.5"
    >
      <View
        className={`size-10 items-center justify-center rounded-full ${highlight ? "bg-route" : "bg-surface"}`}
      >
        <Icon name={icon} size={19} colorClassName={highlight ? "accent-on-brand" : "accent-ink"} weight="semibold" />
      </View>
      <View
        className={`ml-3 min-w-0 flex-1 flex-row items-center py-3.5 pr-3.5 ${
          divider ? "border-t border-hairline" : ""
        }`}
      >
        <View className="min-w-0 flex-1">
          <Text className={`${T.bodyStrong} text-ink`} numberOfLines={1}>
            {title}
          </Text>
          <Text className={`${T.sub} mt-0.5 text-muted`} numberOfLines={1}>
            {detail}
          </Text>
        </View>
        {loading ? (
          <ActivityIndicator size="small" colorClassName="accent-muted" />
        ) : (
          <Icon name="chevron-right" size={18} colorClassName="accent-faint" weight="semibold" />
        )}
      </View>
    </PressableScale>
  );
}

function EndpointRow({
  slot,
  value,
  divider,
  disabled,
  onPress,
}: {
  slot: RouteSlot;
  value: string | null;
  divider?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const label = slot === "origin" ? "Desde" : "Hasta";
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${slot === "origin" ? "Salida" : "Llegada"}: ${value ?? "sin elegir"}`}
      accessibilityHint="Toca para cambiarla"
      disabled={disabled}
      scaleTo={0.98}
      onPress={onPress}
      className="h-12 flex-row items-center"
    >
      <View className="w-10 items-center">
        <SlotMarker slot={slot} />
      </View>
      <View
        className={`h-full min-w-0 flex-1 flex-row items-center pr-2 ${divider ? "border-t border-hairline" : ""}`}
      >
        <Text className={`${T.sub} w-13 text-muted`}>{label}</Text>
        <Text className={`${T.bodyStrong} min-w-0 flex-1 text-ink`} numberOfLines={1}>
          {value ?? "Sin elegir"}
        </Text>
      </View>
    </PressableScale>
  );
}

function RouteSummary({
  routing,
  distanceLabel,
  durationLabel,
  routeMeta,
  streetSourceLabel,
}: {
  routing: boolean;
  distanceLabel: string | null;
  durationLabel: string | null;
  routeMeta: string | null;
  streetSourceLabel: string | null;
}) {
  if (routing) {
    return (
      <View className="h-8 flex-row items-center">
        <ActivityIndicator size="small" colorClassName="accent-muted" />
        <Text className={`${T.callout} ml-2 text-muted`}>Calculando la mejor ruta…</Text>
      </View>
    );
  }
  if (!distanceLabel) return null;
  const headline = durationLabel ?? distanceLabel;
  const { legs, notes } = parseRouteMeta(routeMeta);
  const showLegs = legs.length > 1 || legs.some((leg) => leg.place);
  const inline = [
    durationLabel ? distanceLabel : null,
    ...(showLegs ? [] : legs.map((leg) => leg.mode)),
    ...notes,
  ].filter(Boolean);
  return (
    <View accessible accessibilityLabel={[distanceLabel, durationLabel, routeMeta].filter(Boolean).join(", ")}>
      <View className="flex-row items-baseline">
        <Text className={`${T.display} text-ink`} style={NUMERIC}>
          {headline}
        </Text>
        {inline.length ? (
          <Text className={`${T.body} ml-2 min-w-0 flex-1 text-muted`} style={NUMERIC} numberOfLines={1}>
            {inline.join(" · ")}
          </Text>
        ) : null}
      </View>
      {showLegs ? (
        <Text className={`${T.sub} mt-1 text-muted`} numberOfLines={2}>
          {legSentence(legs.map((leg) => leg.text))}
        </Text>
      ) : null}
      {streetSourceLabel ? (
        <Text className={`${T.caption} mt-1 text-muted`}>{streetSourceLabel}</Text>
      ) : null}
    </View>
  );
}

/** Separa "a pie hasta P7 · en carro hasta P6 · luego a pie" en tramos; lo que no es un tramo queda como nota. */
function parseRouteMeta(meta: string | null) {
  const legs: { mode: string; place: string | null; text: string }[] = [];
  const notes: string[] = [];
  for (const raw of meta?.split(" · ") ?? []) {
    const part = raw.trim();
    const match = /^(?:luego )?(a pie|en carro|en bici|en moto)(?: hasta (.+))?$/.exec(part);
    if (match) {
      legs.push({ mode: match[1], place: match[2] ?? null, text: part.replace(/^luego /, "") });
    } else if (part) notes.push(part);
  }
  return { legs, notes };
}

/** "A pie hasta P7, en carro hasta P6 y luego a pie". */
function legSentence(parts: string[]) {
  const sentence =
    parts.length <= 1 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} y luego ${parts[parts.length - 1]}`;
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

export function RouteSheet({
  bottomOffset,
  maxHeight,
  onHeight,
  searchSlot,
  onPickSlot,
  originName,
  destinationName,
  onSwap,
  onClose,
  distanceLabel,
  durationLabel,
  routeMeta,
  streetSourceLabel = null,
  error,
  routing = false,
  locating = false,
  onUseMyLocation,
  onSearchPlace,
  streetProfile = "foot-walking",
  onStreetProfileChange,
  nightChoiceOpen = false,
  onChooseWalkCost,
  presetName = null,
  presetStops = null,
  pendingPresetName = null,
  closureNotice = null,
  visible,
  onExited,
}: RouteSheetProps) {
  const [expanded, setExpanded] = useState(true);
  const hasPreset = Boolean(presetStops && presetStops.length > 0);

  const stepKey = [searchSlot, presetName, pendingPresetName, error, nightChoiceOpen].join("|");
  const [lastStepKey, setLastStepKey] = useState(stepKey);
  if (stepKey !== lastStepKey) {
    setLastStepKey(stepKey);
    setExpanded(true);
  }

  const routeKey = distanceLabel ? `${distanceLabel}|${durationLabel ?? ""}|${routeMeta ?? ""}` : null;
  const lastRouteKey = useRef<string | null>(null);
  useEffect(() => {
    if (routing) return;
    if (routeKey && routeKey !== lastRouteKey.current) hapticSuccess();
    lastRouteKey.current = routeKey;
  }, [routeKey, routing]);

  useEffect(() => {
    if (error) hapticWarning();
  }, [error]);

  /** Paso en el que está el usuario: elegir un extremo o ver la ruta ya armada. */
  const picking: RouteSlot | null = hasPreset || nightChoiceOpen ? null : searchSlot;
  const pickingValue = picking === "origin" ? originName : picking === "destination" ? destinationName : null;

  let eyebrow: string | undefined;
  let title: string;
  let subtitle: ReactNode;
  if (hasPreset) {
    eyebrow = "Recorrido";
    title = presetName ?? "Recorrido";
  } else if (nightChoiceOpen) {
    title = "¿Cómo quieres ir?";
    subtitle = "De noche puedes elegir entre la ruta más corta o la más iluminada";
  } else if (picking === "origin") {
    eyebrow = pendingPresetName ? "Recorrido" : undefined;
    title = pendingPresetName ?? "¿Desde dónde sales?";
    subtitle = pendingPresetName ? (
      "Elige desde dónde sales para empezar"
    ) : destinationName ? (
      <ContextLine slot="destination" text={`Hacia ${destinationName}`} />
    ) : undefined;
  } else if (picking === "destination") {
    title = "¿A dónde vas?";
    subtitle = originName ? <ContextLine slot="origin" text={`Desde ${originName}`} /> : undefined;
  } else {
    eyebrow = "Ruta a";
    title = destinationName ?? "Tu ruta";
  }
  if (picking && !expanded) subtitle = "Toca un lugar en el mapa o búscalo arriba";
  const showSummary = !picking && !nightChoiceOpen;

  return (
    <SnapSheet
      bottomOffset={bottomOffset}
      maxHeight={maxHeight}
      onHeight={onHeight}
      visible={visible}
      onExited={onExited}
      expanded={expanded}
      onExpandedChange={setExpanded}
      header={({ toggle }) => (
        <SheetHeader
          size="context"
          eyebrow={eyebrow}
          title={title}
          subtitle={
            showSummary ? (
              <RouteSummary
                routing={routing}
                distanceLabel={distanceLabel}
                durationLabel={durationLabel}
                routeMeta={routeMeta}
                streetSourceLabel={streetSourceLabel}
              />
            ) : (
              subtitle
            )
          }
          expanded={expanded}
          onToggle={toggle}
          toggleLabel="ruta"
          onClose={onClose}
          closeLabel="Terminar ruta"
        />
      )}
    >
      <Animated.View key={hasPreset ? "preset" : nightChoiceOpen ? "night" : picking ? `pick-${picking}` : "route"} entering={FadeIn.duration(180)}>
      {hasPreset ? (
        <StopTimeline
          stops={presetStops!.map((stop) => ({
            key: `${stop.letter}-${stop.name}`,
            badge: stop.letter,
            name: stop.name,
          }))}
        />
      ) : nightChoiceOpen ? (
        <View>
          {NIGHT_OPTIONS.map((option) => (
            <PressableScale
              key={option.id}
              accessibilityRole="button"
              accessibilityLabel={option.title}
              disabled={routing}
              haptic="select"
              onPress={() => onChooseWalkCost?.(option.id)}
              className="mb-2 flex-row items-center bg-grouped px-4 py-3.5"
              style={{ borderRadius: 20, ...CONTINUOUS }}
            >
              <View className="mr-3 size-10 items-center justify-center rounded-full bg-surface">
                <Icon name={option.icon} size={20} colorClassName="accent-ink" weight="semibold" />
              </View>
              <View className="min-w-0 flex-1">
                <Text className={`${T.bodyStrong} text-ink`}>{option.title}</Text>
                <Text className={`${T.sub} mt-0.5 text-muted`}>{option.detail}</Text>
              </View>
              <Icon name="chevron-right" size={18} colorClassName="accent-faint" weight="semibold" />
            </PressableScale>
          ))}
        </View>
      ) : picking ? (
        <View>
          <View className="overflow-hidden bg-grouped" style={{ borderRadius: 20, ...CONTINUOUS }}>
            {picking === "origin" && onUseMyLocation ? (
              <ChoiceRow
                icon="my-location"
                title="Mi ubicación"
                detail={locating ? "Buscándote…" : "Sal desde donde estás ahora"}
                accessibilityLabel="Usar mi ubicación como salida"
                loading={locating}
                highlight
                onPress={onUseMyLocation}
              />
            ) : null}
            {onSearchPlace ? (
              <ChoiceRow
                icon="search"
                title="Buscar un lugar"
                detail="Por nombre o código, como E19"
                divider={picking === "origin" && Boolean(onUseMyLocation)}
                onPress={onSearchPlace}
              />
            ) : null}
            <ChoiceRow
              icon="touch-app"
              title="Elegir en el mapa"
              detail="Toca un edificio del campus"
              divider={Boolean(onSearchPlace) || (picking === "origin" && Boolean(onUseMyLocation))}
              onPress={() => setExpanded(false)}
            />
          </View>
          {pickingValue ? (
            <Button
              label="Cancelar"
              variant="plain"
              size="md"
              accessibilityLabel={`Mantener ${picking === "origin" ? "la salida" : "la llegada"} actual`}
              onPress={() => onPickSlot(picking)}
              className="mt-2"
            />
          ) : null}
        </View>
      ) : (
        <View>
          <SegmentedControl
            options={MODES}
            value={streetProfile}
            onChange={onStreetProfileChange}
            disabled={routing}
            className="mb-3"
          />
          <View className="flex-row items-center bg-grouped py-1 pr-1.5" style={{ borderRadius: 20, ...CONTINUOUS }}>
            <View className="min-w-0 flex-1">
              <View pointerEvents="none" className="absolute bottom-0 left-0 top-0 w-10 items-center justify-center">
                <View className="items-center" style={{ gap: 3 }}>
                  {[0, 1, 2].map((dot) => (
                    <View key={dot} className="size-[3px] rounded-full bg-faint" />
                  ))}
                </View>
              </View>
              <EndpointRow slot="origin" value={originName} onPress={() => onPickSlot("origin")} />
              <EndpointRow
                slot="destination"
                value={destinationName}
                divider
                onPress={() => onPickSlot("destination")}
              />
            </View>
            <IconButton
              icon="swap-vert"
              variant="elevated"
              accessibilityLabel="Intercambiar salida y llegada"
              disabled={routing}
              onPress={onSwap}
              haptic="select"
            />
          </View>
        </View>
      )}
      </Animated.View>

      {error ? <Notice tone="danger" text={error} className="mt-3" /> : null}

      {closureNotice ? (
        <Notice
          tone={NOTICE_TONE[closureNotice.tone]}
          icon="block"
          text={closureNotice.text}
          actionLabel={closureNotice.actionLabel}
          onAction={closureNotice.onAction}
          className="mt-3"
        />
      ) : null}
    </SnapSheet>
  );
}
