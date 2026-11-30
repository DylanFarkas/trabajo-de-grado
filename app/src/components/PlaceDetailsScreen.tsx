import { useCallback, useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/auth";
import {
  BATHROOM_AUDIENCE_LABELS,
  bathroomsForCode,
  countByAudience,
  groupBathroomsByFloor,
  joinList,
  type BathroomAudienceCount,
} from "@/bathrooms";
import { ContributionComposer } from "@/components/ContributionComposer";
import { Icon, type IconName } from "@/components/Icon";
import { Button, IconButton } from "@/components/ui/Button";
import { ActionTile, Notice, SectionHeader } from "@/components/ui/parts";
import { useSlideOverClose, useSlideOverOpened } from "@/components/ui/SlideOver";
import { CONTINUOUS } from "@/components/ui/Surface";
import { NUMERIC, T } from "@/components/ui/type";
import { fetchPublishedInfo, formatShortDate, submitInfo, type PublishedInfo } from "@/contributions";
import { useMapPanel, type PlaceDetailsTarget } from "@/map-panel";
import type { BathroomAudience, BathroomUnit } from "@/types/campus";

const DESCRIPTION_PREVIEW_LINES = 3;
const TOP_BAR_HEIGHT = 52;
/** Scroll a partir del cual el título grande pasa a la barra superior. */
const TITLE_COLLAPSE_START = 70;
const TITLE_COLLAPSE_END = 110;

function AboutSection({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const toggle = () => setExpanded((value) => !value);

  return (
    <View>
      <SectionHeader title="Sobre este espacio" />
      <Pressable
        accessibilityRole={overflows ? "button" : undefined}
        accessibilityHint={overflows ? (expanded ? "Muestra menos" : "Muestra el texto completo") : undefined}
        onPress={overflows ? toggle : undefined}
      >
        <Text
          className={`${T.body} text-ink-2`}
          numberOfLines={expanded ? undefined : DESCRIPTION_PREVIEW_LINES}
          onTextLayout={(event) => {
            if (!expanded && event.nativeEvent.lines.length >= DESCRIPTION_PREVIEW_LINES) setOverflows(true);
          }}
        >
          {text}
        </Text>
        {overflows || expanded ? (
          <Text className={`${T.calloutStrong} mt-2 text-ink`}>{expanded ? "Leer menos" : "Leer más"}</Text>
        ) : null}
      </Pressable>
    </View>
  );
}

/** Esqueleto que respira mientras llegan los aportes (quieto con "reducir movimiento"). */
function InfoSkeleton({ animate }: { animate: boolean }) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    // Quieto mientras la ficha entra: el pulso obligaría a redibujar la capa animada.
    if (reduceMotion || !animate) return;
    pulse.set(withRepeat(withTiming(0.45, { duration: 800 }), -1, true));
  }, [pulse, reduceMotion, animate]);
  const style = useAnimatedStyle(() => ({ opacity: pulse.get() }));

  return (
    <Animated.View style={style} accessibilityLabel="Cargando información">
      {[0, 1].map((key) => (
        <View key={key} className="mb-3 border border-hairline p-4" style={{ borderRadius: 20, ...CONTINUOUS }}>
          <View className="flex-row items-center">
            <View className="size-8 rounded-full bg-fill" />
            <View className="ml-2.5 h-2.5 w-1/3 rounded-full bg-fill" />
          </View>
          <View className="mt-4 h-3 w-11/12 rounded-full bg-fill" />
          <View className="mt-2.5 h-3 w-3/5 rounded-full bg-fill" />
        </View>
      ))}
    </Animated.View>
  );
}

function initials(name: string | null) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "")).toUpperCase() || "?";
}

function InfoCard({ entry }: { entry: PublishedInfo }) {
  return (
    <View className="mb-3 bg-grouped px-4 pb-3.5 pt-4" style={{ borderRadius: 20, ...CONTINUOUS }}>
      <Text className={`${T.body} text-ink`}>{entry.body}</Text>
      <View className="mt-3 flex-row items-center">
        <View className="size-6 items-center justify-center rounded-full bg-surface">
          <Text className="text-[10px] font-bold text-ink-2">{initials(entry.authorName)}</Text>
        </View>
        <Text className={`${T.captionStrong} ml-2 min-w-0 shrink text-ink-2`} numberOfLines={1}>
          {entry.authorName ?? "Comunidad"}
        </Text>
        <Text className={`${T.caption} text-muted`}> · {formatShortDate(entry.createdAt)}</Text>
      </View>
    </View>
  );
}

const AUDIENCE_STYLES: Record<BathroomAudience, { icon: IconName; wash: string; ink: string; accent: string }> = {
  mujeres: {
    icon: "woman",
    wash: "bg-audience-women-wash",
    ink: "text-audience-women",
    accent: "accent-audience-women",
  },
  hombres: { icon: "man", wash: "bg-audience-men-wash", ink: "text-audience-men", accent: "accent-audience-men" },
  mixto: { icon: "wc", wash: "bg-audience-mixed-wash", ink: "text-audience-mixed", accent: "accent-audience-mixed" },
};

function audienceKey(units: BathroomUnit[]) {
  return countByAudience(units)
    .map((entry) => `${entry.publico}:${entry.count}`)
    .join("|");
}

/** Texto para lectores de pantalla: «1 de mujeres y 1 de hombres». */
function describeAudiences(tally: BathroomAudienceCount[]) {
  return joinList(
    tally.map((entry) => {
      const label = BATHROOM_AUDIENCE_LABELS[entry.publico].toLowerCase();
      if (entry.publico === "mixto") return entry.count === 1 ? "1 mixto" : `${entry.count} mixtos`;
      return `${entry.count} de ${label}`;
    }),
  );
}

/** «1–3» si los pisos son seguidos; si no, «1, 2 y 4». */
function floorsLabel(floors: number[]) {
  if (floors.length === 1) return String(floors[0]);
  const consecutive = floors.every((floor, index) => index === 0 || floor === floors[index - 1] + 1);
  return consecutive ? `${floors[0]}–${floors[floors.length - 1]}` : joinList(floors);
}

/** Etiqueta de color: para quién es el baño y cuántos hay. */
function AudiencePill({ entry }: { entry: BathroomAudienceCount }) {
  const style = AUDIENCE_STYLES[entry.publico];
  return (
    <View className={`mb-1.5 mr-1.5 h-8 flex-row items-center rounded-full pl-2 pr-3 ${style.wash}`}>
      <Icon name={style.icon} size={16} colorClassName={style.accent} />
      <Text className={`${T.captionStrong} ml-1 ${style.ink}`} maxFontSizeMultiplier={1.3}>
        {BATHROOM_AUDIENCE_LABELS[entry.publico]}
        {entry.count > 1 ? <Text className="font-bold" style={NUMERIC}>{` ×${entry.count}`}</Text> : null}
      </Text>
    </View>
  );
}

type BathroomRow = { key: string; floorTitle: string; floorValue: string; note: string | null; tally: BathroomAudienceCount[] };

function BathroomSection({ code }: { code: string }) {
  const units = bathroomsForCode(code);
  if (units.length === 0) return null;
  const groups = groupBathroomsByFloor(units);
  const floors = groups.map((group) => group.piso);
  const sameOnEveryFloor =
    groups.length > 1 && groups.every((group) => audienceKey(group.units) === audienceKey(groups[0].units));

  const rows: BathroomRow[] = sameOnEveryFloor
    ? [
        {
          key: "all",
          floorTitle: "Pisos",
          floorValue: floorsLabel(floors),
          note: "Igual en cada piso",
          tally: countByAudience(groups[0].units),
        },
      ]
    : groups.map((group) => ({
        key: String(group.piso),
        floorTitle: "Piso",
        floorValue: String(group.piso),
        note: null,
        tally: countByAudience(group.units),
      }));

  const summary = `${units.length} ${units.length === 1 ? "baño" : "baños"} · ${
    floors.length === 1 ? `piso ${floors[0]}` : `${floors.length} pisos`
  }`;

  return (
    <View>
      <SectionHeader
        title="Baños"
        action={<Text className={`${T.sub} text-muted`}>{summary}</Text>}
      />
      <View className="bg-grouped px-3" style={{ borderRadius: 20, ...CONTINUOUS }}>
        {rows.map((row, index) => (
          <View
            key={row.key}
            accessible
            accessibilityLabel={`${row.floorTitle} ${row.floorValue}: ${describeAudiences(row.tally)}${
              row.note ? `, ${row.note.toLowerCase()}` : ""
            }`}
            className={`flex-row items-center py-3 ${index > 0 ? "border-t border-hairline" : ""}`}
          >
            <View
              className="h-14 min-w-14 items-center justify-center bg-surface px-2"
              style={{ borderRadius: 16, ...CONTINUOUS }}
            >
              <Text className="text-[10px] font-semibold uppercase tracking-[0.5px] text-muted">{row.floorTitle}</Text>
              <Text className="text-[19px] font-bold leading-6 text-ink" style={NUMERIC} numberOfLines={1}>
                {row.floorValue}
              </Text>
            </View>
            <View className="ml-3 min-w-0 flex-1 pt-1.5">
              <View className="flex-row flex-wrap">
                {row.tally.map((entry) => (
                  <AudiencePill key={entry.publico} entry={entry} />
                ))}
              </View>
              {row.note ? <Text className={`${T.caption} mb-1 text-muted`}>{row.note}</Text> : null}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Columna de la franja de datos: rótulo diminuto arriba y el valor debajo. */
function MetaItem({
  label,
  value,
  icon,
  iconClassName,
  divider,
}: {
  label: string;
  value: string;
  icon?: IconName;
  iconClassName?: string;
  divider: boolean;
}) {
  return (
    <View
      className={`min-w-[76px] flex-1 px-3 ${divider ? "border-l border-hairline" : ""}`}
      accessible
      accessibilityLabel={`${label}: ${value}`}
    >
      <Text className="text-[11px] font-semibold uppercase tracking-[0.5px] text-muted" numberOfLines={1}>
        {label}
      </Text>
      <View className="mt-1 flex-row items-center">
        {icon ? (
          <View className="mr-1">
            <Icon name={icon} size={15} colorClassName={iconClassName ?? "accent-ink"} />
          </View>
        ) : null}
        <Text className={`${T.headline} text-ink`} style={NUMERIC} numberOfLines={1}>
          {value}
        </Text>
      </View>
    </View>
  );
}

/** Invitación a aportar cuando nadie ha contado nada todavía. */
function CommunityEmpty({ place, onAdd, signedIn }: { place: string; onAdd: () => void; signedIn: boolean }) {
  return (
    <View className="items-center bg-grouped px-6 py-6" style={{ borderRadius: 22, ...CONTINUOUS }}>
      <View className="size-12 items-center justify-center rounded-full bg-surface">
        <Icon name="forum" size={22} colorClassName="accent-ink-2" />
      </View>
      <Text className={`${T.bodyStrong} mt-3 text-center text-ink`}>Aún nadie ha contado nada</Text>
      <Text className={`${T.sub} mt-1 text-center text-muted`}>
        Horarios, servicios o cómo entrar a {place}: lo que sepas le sirve a quien viene por primera vez.
      </Text>
      <Button
        label={signedIn ? "Aportar información" : "Entrar para aportar"}
        icon="edit-note"
        size="sm"
        variant="secondary"
        onPress={onAdd}
        className="mt-4"
      />
    </View>
  );
}

const BOTTOM_BAR_HEIGHT = 76;

export function PlaceDetailsScreen({ target }: { target: PlaceDetailsTarget }) {
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const { openProfile, routeToPlace } = useMapPanel();
  const close = useSlideOverClose();
  // Los aportes se piden cuando la ficha terminó de entrar: su llegada no
  // interrumpe la animación (mientras tanto se ve el esqueleto).
  const opened = useSlideOverOpened();
  const userId = profile?.id ?? null;
  const [info, setInfo] = useState<PublishedInfo[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [composerKey, setComposerKey] = useState(0);
  const [composerOpen, setComposerOpen] = useState(false);
  const [bottomBarOn, setBottomBarOn] = useState(false);
  const scrollY = useSharedValue(0);
  /** Borde inferior de la fila de acciones: al pasarlo aparece la barra fija de abajo. */
  const actionsBottom = useSharedValue(100000);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setInfo(await fetchPublishedInfo(target.code));
    } catch (caught) {
      setLoadError(caught instanceof Error ? caught.message : "No se pudo cargar la información.");
      setInfo((current) => current ?? []);
    }
  }, [target.code]);

  useEffect(() => {
    if (opened) void load();
  }, [load, opened]);

  useEffect(() => {
    if (!userId) setComposerOpen(false);
  }, [userId]);

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
  });

  const barTitleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.get(), [TITLE_COLLAPSE_START, TITLE_COLLAPSE_END], [0, 1], Extrapolation.CLAMP),
    transform: [
      {
        translateY: interpolate(scrollY.get(), [TITLE_COLLAPSE_START, TITLE_COLLAPSE_END], [6, 0], Extrapolation.CLAMP),
      },
    ],
  }));
  const barDividerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.get(), [0, 24], [0, 1], Extrapolation.CLAMP),
  }));

  // La barra de abajo solo aparece cuando las acciones de arriba ya no se ven:
  // así nunca hay dos "Cómo llegar" a la vez.
  const showBar = useDerivedValue(() =>
    withTiming(scrollY.get() > actionsBottom.get() ? 1 : 0, { duration: 220 }),
  );
  useAnimatedReaction(
    () => scrollY.get() > actionsBottom.get(),
    (on, previous) => {
      if (on !== previous) scheduleOnRN(setBottomBarOn, on);
    },
  );
  const bottomBarStyle = useAnimatedStyle(() => ({
    opacity: showBar.get(),
    transform: [{ translateY: (1 - showBar.get()) * 24 }],
  }));

  const openComposer = () => {
    if (!userId) {
      openProfile();
      return;
    }
    setComposerKey((key) => key + 1);
    setComposerOpen(true);
  };

  const goBack = () => close();
  // La ficha sale primero y la ruta se arma ya con el mapa a la vista.
  const goToPlace = () => close(() => routeToPlace(target.code));

  const count = info?.length ?? 0;
  const bathroomCount = bathroomsForCode(target.code).length;
  const meta: { label: string; value: string; icon?: IconName; iconClassName?: string }[] = [
    { label: "Código", value: target.code.toUpperCase() },
  ];
  if (target.official != null) {
    meta.push(
      target.official
        ? { label: "Sitio", value: "Oficial", icon: "star", iconClassName: "accent-brand" }
        : { label: "Sitio", value: "Comunidad" },
    );
  }
  if (bathroomCount > 0) meta.push({ label: "Baños", value: String(bathroomCount), icon: "wc", iconClassName: "accent-ink-2" });
  meta.push({ label: "Aportes", value: info === null ? "—" : String(count) });

  return (
    <View className="flex-1 bg-surface">
      <View style={{ paddingTop: insets.top }} className="z-10 bg-surface">
        <View className="flex-row items-center px-3" style={{ height: TOP_BAR_HEIGHT }}>
          <IconButton icon="arrow-back" size="lg" variant="plain" accessibilityLabel="Volver al mapa" onPress={goBack} />
          <Animated.Text
            className={`${T.headline} mx-2 min-w-0 flex-1 text-center text-ink`}
            numberOfLines={1}
            style={barTitleStyle}
            importantForAccessibility="no"
            accessibilityElementsHidden
          >
            {target.title}
          </Animated.Text>
          <View className="size-11" />
        </View>
        <Animated.View className="h-px bg-hairline" style={barDividerStyle} />
      </View>

      <Animated.ScrollView
        style={{ flex: 1 }}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 4,
          paddingBottom: BOTTOM_BAR_HEIGHT + Math.max(insets.bottom, 12) + 24,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Encabezado: monograma, categorías y título grande. */}
        <View className="flex-row items-center">
          <View>
            <View
              className="h-16 min-w-16 items-center justify-center bg-grouped px-2.5"
              style={{ borderRadius: 20, ...CONTINUOUS }}
            >
              <Text className="text-[17px] font-bold tracking-[-0.3px] text-ink" numberOfLines={1}>
                {target.code.slice(0, 5)}
              </Text>
            </View>
            {target.official ? (
              <View
                className="absolute -right-1.5 -top-1.5 size-6 items-center justify-center rounded-full border-2 border-surface bg-brand"
                accessibilityLabel="Sitio oficial"
              >
                <Icon name="star" size={12} colorClassName="accent-on-brand" />
              </View>
            ) : null}
          </View>
          {target.categories.length > 0 ? (
            <Text className={`${T.calloutStrong} ml-4 min-w-0 flex-1 text-muted`} numberOfLines={2}>
              {target.categories.join(" · ")}
            </Text>
          ) : null}
        </View>

        <Text className={`${T.largeTitle} mt-4 text-ink`} accessibilityRole="header">
          {target.title}
        </Text>
        {target.subtitle ? <Text className={`${T.body} mt-1 text-muted`}>{target.subtitle}</Text> : null}

        {/* Acciones arriba, como en Apple Maps: lo que más se hace, primero. */}
        <View
          className="mt-5 flex-row"
          onLayout={(event) => {
            const { y, height } = event.nativeEvent.layout;
            actionsBottom.set(y + height - 8);
          }}
        >
          <ActionTile
            primary
            icon="near-me"
            label="Cómo llegar"
            accessibilityLabel={`Cómo llegar a ${target.title}`}
            onPress={goToPlace}
          />
          <ActionTile
            icon="edit-note"
            label="Aportar"
            accessibilityLabel={userId ? "Aportar información" : "Inicia sesión para aportar información"}
            onPress={openComposer}
            className="ml-2"
          />
        </View>

        {/* Franja de datos que se leen de un vistazo. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="-mx-5 mt-5"
          contentContainerClassName="px-5"
        >
          <View className="flex-row border-y border-hairline py-3.5" style={{ minWidth: "100%" }}>
            {meta.map((item, index) => (
              <MetaItem key={item.label} {...item} divider={index > 0} />
            ))}
          </View>
        </ScrollView>

        {target.description ? <AboutSection text={target.description} /> : null}

        <BathroomSection code={target.code} />

        <SectionHeader
          title="De la comunidad"
          count={count}
          action={
            count > 0 ? (
              <View className="flex-row items-center" accessibilityLabel="Revisada por la universidad">
                <Icon name="verified" size={15} colorClassName="accent-success" />
                <Text className={`${T.captionStrong} ml-1 text-success`}>Revisada</Text>
              </View>
            ) : null
          }
        />
        {info === null ? (
          <InfoSkeleton animate={opened} />
        ) : count > 0 ? (
          <>
            {info.map((entry) => (
              <InfoCard key={entry.id} entry={entry} />
            ))}
            <Text className={`${T.caption} mt-1 px-1 text-muted`}>
              Un administrador revisa cada aporte antes de publicarlo.
            </Text>
          </>
        ) : loadError ? null : (
          <CommunityEmpty place={target.title} onAdd={openComposer} signedIn={Boolean(userId)} />
        )}

        {loadError ? (
          <Notice
            tone="danger"
            icon="wifi-off"
            text={loadError}
            actionLabel="Reintentar"
            onAction={() => {
              setInfo(null);
              void load();
            }}
            className="mt-1"
          />
        ) : null}
      </Animated.ScrollView>

      {/* Barra fija: aparece al bajar, cuando las acciones de arriba ya no se ven. */}
      <Animated.View
        pointerEvents={bottomBarOn ? "auto" : "none"}
        accessibilityElementsHidden={!bottomBarOn}
        importantForAccessibility={bottomBarOn ? "auto" : "no-hide-descendants"}
        className="elev-up absolute bottom-0 left-0 right-0 flex-row items-center bg-surface px-5 pt-3"
        style={[{ paddingBottom: Math.max(insets.bottom, 12) + 4 }, bottomBarStyle]}
      >
        <View className="mr-3 min-w-0 flex-1">
          <Text className={`${T.bodyStrong} text-ink`} numberOfLines={1}>
            {target.title}
          </Text>
          <Text className={`${T.caption} text-muted`} numberOfLines={1}>
            {target.categories[0] ?? target.code.toUpperCase()}
          </Text>
        </View>
        <Button
          label="Cómo llegar"
          icon="near-me"
          size="md"
          accessibilityLabel={`Cómo llegar a ${target.title}`}
          onPress={goToPlace}
        />
      </Animated.View>

      {userId ? (
        <ContributionComposer
          key={composerKey}
          visible={composerOpen}
          placeName={target.title}
          onClose={() => setComposerOpen(false)}
          onSubmit={(body) => submitInfo(target.code, userId, body)}
          onSeeMine={() => {
            setComposerOpen(false);
            // En iOS la hoja del aporte tiene que terminar de cerrarse antes de abrir el perfil.
            setTimeout(openProfile, Platform.OS === "ios" ? 500 : 0);
          }}
        />
      ) : null}
    </View>
  );
}
