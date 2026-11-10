import { useCallback, useEffect, useState, type ComponentProps } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { SafeAreaView } from "react-native-safe-area-context";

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
import { Icon } from "@/components/Icon";
import { Button, IconButton } from "@/components/ui/Button";
import { Chip, EmptyState, Notice, SectionHeader } from "@/components/ui/parts";
import { T } from "@/components/ui/type";
import { fetchPublishedInfo, formatShortDate, submitInfo, type PublishedInfo } from "@/contributions";
import { useMapPanel, type PlaceDetailsTarget } from "@/map-panel";
import type { BathroomAudience, BathroomUnit } from "@/types/campus";

const DESCRIPTION_PREVIEW_LINES = 3;

function AboutSection({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const toggle = () => setExpanded((value) => !value);

  return (
    <View>
      <SectionHeader
        title="Sobre este espacio"
        action={
          <IconButton
            icon={expanded ? "expand-less" : "expand-more"}
            size="sm"
            accessibilityLabel={expanded ? "Contraer descripción" : "Expandir descripción"}
            onPress={toggle}
          />
        }
      />
      <Pressable accessible={false} onPress={toggle}>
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
          <Text className="mt-2 text-[14px] font-bold text-brand-ink">{expanded ? "Leer menos" : "Leer más"}</Text>
        ) : null}
      </Pressable>
    </View>
  );
}

function InfoSkeleton() {
  return (
    <View>
      {[0, 1].map((key) => (
        <View key={key} className="mb-3 rounded-3xl border border-hairline p-4">
          <View className="flex-row items-center">
            <View className="size-8 rounded-full bg-fill" />
            <View className="ml-2.5 h-2.5 w-1/3 rounded-full bg-fill" />
          </View>
          <View className="mt-4 h-3 w-11/12 rounded-full bg-fill" />
          <View className="mt-2.5 h-3 w-3/5 rounded-full bg-fill" />
        </View>
      ))}
    </View>
  );
}

function initials(name: string | null) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "")).toUpperCase() || "?";
}

function InfoCard({ entry }: { entry: PublishedInfo }) {
  return (
    <View className="mb-3 rounded-3xl border border-hairline bg-surface p-4">
      <View className="flex-row items-center">
        <View className="size-8 items-center justify-center rounded-full bg-ink">
          <Text className="text-[11px] font-extrabold text-on-ink">{initials(entry.authorName)}</Text>
        </View>
        <View className="ml-2.5 min-w-0 flex-1">
          <Text className="text-[13px] font-bold text-ink" numberOfLines={1}>
            {entry.authorName ?? "Comunidad"}
          </Text>
          <Text className={`${T.caption} text-muted`}>{formatShortDate(entry.createdAt)}</Text>
        </View>
        <View className="flex-row items-center" accessibilityLabel="Información verificada">
          <Icon name="verified" size={15} colorClassName="accent-success" />
          <Text className="ml-1 text-[12px] font-semibold text-success">Verificado</Text>
        </View>
      </View>
      <Text className={`${T.body} mt-3 text-ink`}>{entry.body}</Text>
    </View>
  );
}

const AUDIENCE_STYLES: Record<
  BathroomAudience,
  { icon: ComponentProps<typeof MaterialIcons>["name"]; soft: string; strong: string }
> = {
  mujeres: { icon: "woman", soft: "#fcebf1", strong: "#a8385f" },
  hombres: { icon: "man", soft: "#e6eef8", strong: "#2c5c8f" },
  mixto: { icon: "wc", soft: "#eee9f6", strong: "#5f4790" },
};

function audienceKey(units: BathroomUnit[]) {
  return countByAudience(units)
    .map((entry) => `${entry.publico}:${entry.count}`)
    .join("|");
}

function describeAudiences(tally: BathroomAudienceCount[]) {
  const withCounts = tally.some((entry) => entry.count > 1);
  const text = joinList(
    tally.map((entry) => {
      const label = BATHROOM_AUDIENCE_LABELS[entry.publico].toLowerCase();
      if (!withCounts) return label;
      if (entry.publico === "mixto") return entry.count === 1 ? "1 mixto" : `${entry.count} mixtos`;
      return `${entry.count} de ${label}`;
    }),
  );
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function AudienceIcons({ tally }: { tally: BathroomAudienceCount[] }) {
  return (
    <View className="flex-row">
      {tally.map((entry, index) => {
        const style = AUDIENCE_STYLES[entry.publico];
        return (
          <View
            key={entry.publico}
            className="size-9 items-center justify-center rounded-full border-2 border-grouped"
            style={{ backgroundColor: style.soft, marginLeft: index === 0 ? 0 : -10, zIndex: tally.length - index }}
          >
            <MaterialIcons name={style.icon} size={18} color={style.strong} />
          </View>
        );
      })}
    </View>
  );
}

type BathroomRow = { key: string; title: string; subtitle: string; tally: BathroomAudienceCount[] };

function BathroomSection({ code }: { code: string }) {
  const units = bathroomsForCode(code);
  if (units.length === 0) return null;
  const groups = groupBathroomsByFloor(units);
  const sameOnEveryFloor = groups.every((group) => audienceKey(group.units) === audienceKey(groups[0].units));

  const rows: BathroomRow[] = sameOnEveryFloor
    ? [
        {
          key: "all",
          title: groups.length === 1 ? `Piso ${groups[0].piso}` : `Pisos ${joinList(groups.map((group) => group.piso))}`,
          subtitle: `${describeAudiences(countByAudience(groups[0].units))}${groups.length > 1 ? " en cada piso" : ""}`,
          tally: countByAudience(groups[0].units),
        },
      ]
    : [...groups].reverse().map((group) => {
        const tally = countByAudience(group.units);
        return { key: String(group.piso), title: `Piso ${group.piso}`, subtitle: describeAudiences(tally), tally };
      });

  return (
    <View>
      <SectionHeader title="Baños" count={units.length} />
      <View className="rounded-3xl bg-grouped px-4">
        {rows.map((row, index) => (
          <View
            key={row.key}
            accessible
            accessibilityLabel={`${row.title}: ${row.subtitle.toLowerCase()}`}
            className={`flex-row items-center py-3.5 ${index > 0 ? "border-t border-hairline" : ""}`}
          >
            <View className="min-w-0 flex-1 pr-3">
              <Text className="text-[15px] font-bold text-ink">{row.title}</Text>
              <Text className={`${T.sub} mt-0.5 text-muted`}>{row.subtitle}</Text>
            </View>
            <AudienceIcons tally={row.tally} />
          </View>
        ))}
      </View>
    </View>
  );
}

export function PlaceDetailsScreen({ target }: { target: PlaceDetailsTarget }) {
  const { profile } = useAuth();
  const { closePlaceDetails, setProfileOpen } = useMapPanel();
  const userId = profile?.id ?? null;
  const [info, setInfo] = useState<PublishedInfo[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [composerKey, setComposerKey] = useState(0);
  const [composerOpen, setComposerOpen] = useState(false);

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
    void load();
  }, [load]);

  useEffect(() => {
    if (!userId) setComposerOpen(false);
  }, [userId]);

  const openComposer = () => {
    setComposerKey((key) => key + 1);
    setComposerOpen(true);
  };

  const count = info?.length ?? 0;
  const bathroomCount = bathroomsForCode(target.code).length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#ffffff" }} edges={["top"]}>
      <View className="flex-row items-center px-5 pb-1 pt-1">
        <IconButton icon="arrow-back" size="lg" accessibilityLabel="Volver al mapa" onPress={closePlaceDetails} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, paddingTop: 12 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center">
          <View className="size-16 items-center justify-center rounded-[20px] bg-ink">
            <Text className="text-[15px] font-extrabold text-on-ink" numberOfLines={1}>
              {target.code.slice(0, 4)}
            </Text>
          </View>
          {target.categories.length > 0 ? (
            <Text className="ml-3.5 min-w-0 flex-1 text-[14px] font-semibold leading-5 text-brand-ink" numberOfLines={2}>
              {target.categories.join(" · ")}
            </Text>
          ) : null}
        </View>

        <Text className={`${T.largeTitle} mt-4 text-ink`}>{target.title}</Text>

        <View className="mt-3 flex-row flex-wrap">
          {target.official != null ? (
            <Chip
              label={target.official ? "Oficial" : "No oficial"}
              icon={target.official ? "star" : "star-border"}
              tone={target.official ? "brand" : "neutral"}
              className="mb-2 mr-2"
            />
          ) : null}
          <Chip
            label={info === null ? "…" : count === 0 ? "Sin aportes" : `${count} ${count === 1 ? "aporte" : "aportes"}`}
            icon="forum"
            className="mb-2 mr-2"
          />
          {bathroomCount > 0 ? (
            <Chip
              label={`${bathroomCount} ${bathroomCount === 1 ? "baño" : "baños"}`}
              icon="wc"
              className="mb-2 mr-2"
            />
          ) : null}
        </View>

        {target.description ? <AboutSection text={target.description} /> : null}

        <BathroomSection code={target.code} />

        <SectionHeader title="Información del espacio" count={count} />
        {info === null ? (
          <InfoSkeleton />
        ) : count > 0 ? (
          info.map((entry) => <InfoCard key={entry.id} entry={entry} />)
        ) : loadError ? null : (
          <EmptyState
            icon="forum"
            title="Aún no hay información"
            text={`Sé la primera persona en contar qué hay en ${target.title}: horarios, servicios o cómo llegar.`}
          />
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
      </ScrollView>

      <View className="bg-surface px-5 pb-3 pt-3 shadow-[0_-8px_24px_rgba(17,17,17,0.07)]">
        {userId ? (
          <Button label="Aportar información" icon="edit-note" onPress={openComposer} />
        ) : (
          <View className="flex-row items-center">
            <View className="min-w-0 flex-1 pr-3">
              <Text className="text-[15px] font-bold text-ink">¿Conoces este espacio?</Text>
              <Text className={`${T.sub} mt-0.5 text-muted`}>Inicia sesión para aportar información.</Text>
            </View>
            <Button
              label="Entrar"
              size="md"
              accessibilityLabel="Iniciar sesión"
              onPress={() => setProfileOpen(true)}
            />
          </View>
        )}
      </View>

      {userId ? (
        <ContributionComposer
          key={composerKey}
          visible={composerOpen}
          placeName={target.title}
          onClose={() => setComposerOpen(false)}
          onSubmit={(body) => submitInfo(target.code, userId, body)}
          onSeeMine={() => {
            setComposerOpen(false);
            closePlaceDetails();
            setProfileOpen(true);
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}
