import { Image } from "expo-image";
import { useCallback, useEffect, useState, type ComponentRef, type Ref } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown, FadeOut } from "react-native-reanimated";

import { Icon, type IconName } from "@/components/Icon";
import { OfficialMark } from "@/components/OfficialMark";
import { PressableScale } from "@/components/ui/PressableScale";
import { ChromeSurface, CONTINUOUS } from "@/components/ui/Surface";
import { T } from "@/components/ui/type";
import type { CampusDestination } from "@/destinations";

type MapHeaderProps = {
  topInset: number;
  showSearch?: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  results: CampusDestination[];
  onSelectResult: (place: CampusDestination) => void;
  placeholder: string;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
  /** Lugares elegidos hace poco, del más reciente al más antiguo. */
  recents?: CampusDestination[];
  onClearRecents?: () => void;
  /** `null` sin sesión. */
  accountName: string | null;
  accountAvatar: string | null;
  onOpenProfile: () => void;
  /** El mapa aparta sus controles mientras se busca. */
  onFocusChange?: (focused: boolean) => void;
};

export const MAP_HEADER_HEIGHT = 52;

/** Accesos rápidos: rellenan la búsqueda con un tipo de lugar. */
const QUICK_FILTERS: { label: string; query: string; icon: IconName }[] = [
  { label: "Baños", query: "Baño", icon: "wc" },
  { label: "Parqueaderos", query: "Parqueadero", icon: "local-parking" },
  { label: "Bicicletas", query: "bicicletas", icon: "directions-bike" },
  { label: "Canchas", query: "Cancha", icon: "sports-soccer" },
  { label: "Bibliotecas", query: "Biblioteca", icon: "local-library" },
];

/** Si el campo desaparece estando enfocado, no llega `onBlur`: se avisa al desmontarse. */
function OnUnmount({ run }: { run: () => void }) {
  useEffect(() => run, [run]);
  return null;
}

function initials(name: string) {
  const parts = name.trim().split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "")).toUpperCase() || "?";
}

function AccountButton({
  name,
  avatar,
  onPress,
}: {
  name: string | null;
  avatar: string | null;
  onPress: () => void;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={name ? `Perfil de ${name}` : "Iniciar sesión"}
      onPress={onPress}
      haptic="tap"
      scaleTo={0.9}
      hitSlop={6}
      className="ml-2 size-9 items-center justify-center overflow-hidden rounded-full bg-fill"
    >
      {avatar ? (
        <Image
          source={{ uri: avatar }}
          style={{ width: 36, height: 36 }}
          contentFit="cover"
          transition={150}
          accessibilityIgnoresInvertColors
        />
      ) : name ? (
        <Text className="text-[13px] font-bold text-ink">{initials(name)}</Text>
      ) : (
        <Icon name="person" size={20} colorClassName="accent-ink-2" />
      )}
    </PressableScale>
  );
}

/** Resalta en negrita el tramo del título que coincide con la búsqueda. */
function HighlightedTitle({ title, query }: { title: string; query: string }) {
  const needle = query.trim().toLowerCase();
  const index = needle ? title.toLowerCase().indexOf(needle) : -1;
  if (index < 0) {
    return (
      <Text className={`${T.bodyStrong} text-ink`} numberOfLines={1}>
        {title}
      </Text>
    );
  }
  return (
    <Text className={`${T.body} text-ink-2`} numberOfLines={1}>
      {title.slice(0, index)}
      <Text className="font-bold text-ink">{title.slice(index, index + needle.length)}</Text>
      {title.slice(index + needle.length)}
    </Text>
  );
}

function PlaceRow({
  place,
  query,
  divider,
  leadingIcon,
  onPress,
}: {
  place: CampusDestination;
  query: string;
  divider: boolean;
  leadingIcon?: IconName;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        place.official == null ? place.title : `${place.title}. ${place.official ? "Sitio oficial" : "Sitio no oficial"}`
      }
      onPress={onPress}
      className="px-1.5"
    >
      {({ pressed }) => (
        <View className={`w-full flex-row items-center px-2.5 ${pressed ? "bg-fill" : ""}`} style={{ borderRadius: 16, ...CONTINUOUS }}>
          <View className="mr-3 size-10 items-center justify-center bg-fill" style={{ borderRadius: 12, ...CONTINUOUS }}>
            {leadingIcon ? (
              <Icon name={leadingIcon} size={18} colorClassName="accent-muted" />
            ) : (
              <Text className="text-[12px] font-bold text-ink" numberOfLines={1}>
                {place.badge ?? place.title.slice(0, 1)}
              </Text>
            )}
          </View>
          <View
            className={`min-w-0 flex-1 flex-row items-center py-3 ${
              divider && !pressed ? "border-t border-hairline" : "border-t border-transparent"
            }`}
          >
            <View className="min-w-0 flex-1">
              <HighlightedTitle title={place.title} query={query} />
              <Text className={`${T.sub} mt-0.5 text-muted`} numberOfLines={1}>
                {place.categories[0] ?? "Campus"}
              </Text>
            </View>
            <OfficialMark official={place.official} compact className="ml-2 shrink-0" />
          </View>
        </View>
      )}
    </Pressable>
  );
}

export function MapHeader({
  topInset,
  showSearch = true,
  query,
  onQueryChange,
  results,
  onSelectResult,
  placeholder,
  inputRef,
  recents = [],
  onClearRecents,
  accountName,
  accountAvatar,
  onOpenProfile,
  onFocusChange,
}: MapHeaderProps) {
  const [focused, setFocused] = useState(false);
  const resetFocus = useCallback(() => {
    setFocused(false);
    onFocusChange?.(false);
  }, [onFocusChange]);
  const hasQuery = query.trim().length > 0;
  const showResults = showSearch && hasQuery;
  const showSuggestions = showSearch && focused && !hasQuery;

  if (!showSearch) return null;

  return (
    <View className="absolute left-4 right-4 z-40" style={{ top: topInset + 8 }} pointerEvents="box-none">
      <ChromeSurface
        radius={MAP_HEADER_HEIGHT / 2}
        elevation="float"
        contentClassName="flex-row items-center pl-2 pr-2"
        contentStyle={{ height: MAP_HEADER_HEIGHT }}
      >
        <View
          className="mr-3 size-9 items-center justify-center rounded-full bg-brand"
          accessible
          accessibilityLabel="Universidad del Valle"
        >
          <Text className="text-[12px] font-bold tracking-[0.3px] text-on-brand" maxFontSizeMultiplier={1}>
            UV
          </Text>
        </View>
        <OnUnmount run={resetFocus} />
        <TextInput
          ref={inputRef}
          value={query}
          onChangeText={onQueryChange}
          onFocus={() => {
            setFocused(true);
            onFocusChange?.(true);
          }}
          onBlur={resetFocus}
          placeholder={placeholder}
          placeholderTextColorClassName="accent-muted"
          selectionColorClassName="accent-brand"
          cursorColorClassName="accent-brand"
          className="h-12 min-w-0 flex-1 font-sans text-[16px] text-ink"
          style={{ paddingVertical: 0, paddingHorizontal: 0, margin: 0, includeFontPadding: false }}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          clearButtonMode="never"
          underlineColorAndroid="transparent"
          accessibilityLabel={placeholder}
          maxFontSizeMultiplier={1.3}
        />
        {query.length > 0 ? (
          <Animated.View entering={FadeIn.duration(120)} exiting={FadeOut.duration(100)}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Borrar búsqueda"
              hitSlop={10}
              onPress={() => onQueryChange("")}
              className="size-7 items-center justify-center rounded-full bg-fill active:opacity-70"
            >
              <Icon name="close" size={14} colorClassName="accent-ink-2" weight="semibold" />
            </Pressable>
          </Animated.View>
        ) : null}
        <AccountButton name={accountName} avatar={accountAvatar} onPress={onOpenProfile} />
      </ChromeSurface>

      {showSuggestions ? (
        <Animated.View entering={FadeInDown.duration(180)} exiting={FadeOut.duration(120)} className="mt-2">
          <ChromeSurface radius={24} elevation="overlay" contentClassName="py-3">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerClassName="px-3"
            >
              {QUICK_FILTERS.map((filter) => (
                <PressableScale
                  key={filter.label}
                  accessibilityRole="button"
                  accessibilityLabel={`Buscar ${filter.label.toLowerCase()}`}
                  haptic="select"
                  onPress={() => onQueryChange(filter.query)}
                  className="mr-2 h-9 flex-row items-center rounded-full bg-fill px-3"
                >
                  <Icon name={filter.icon} size={16} colorClassName="accent-ink-2" />
                  <Text className={`${T.subStrong} ml-1.5 text-ink`}>{filter.label}</Text>
                </PressableScale>
              ))}
            </ScrollView>

            {recents.length > 0 ? (
              <View className="mt-3">
                <View className="flex-row items-center px-4 pb-1">
                  <Text className={`${T.subStrong} flex-1 text-muted`}>Recientes</Text>
                  {onClearRecents ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Borrar recientes"
                      hitSlop={10}
                      onPress={onClearRecents}
                      className="active:opacity-60"
                    >
                      <Text className={`${T.subStrong} text-ink-2`}>Borrar</Text>
                    </Pressable>
                  ) : null}
                </View>
                {recents.map((place, index) => (
                  <PlaceRow
                    key={place.key}
                    place={place}
                    query=""
                    divider={index > 0}
                    leadingIcon="history"
                    onPress={() => onSelectResult(place)}
                  />
                ))}
              </View>
            ) : null}
          </ChromeSurface>
        </Animated.View>
      ) : null}

      {showResults ? (
        <Animated.View entering={FadeInDown.duration(180)} exiting={FadeOut.duration(120)} className="mt-2">
          <ChromeSurface radius={24} elevation="overlay" contentClassName="py-1.5">
            {results.length === 0 ? (
              <View className="flex-row items-center px-4 py-3.5">
                <Icon name="search-off" size={18} colorClassName="accent-muted" />
                <Text className={`${T.body} ml-2.5 text-ink-2`}>No hay lugares con ese nombre</Text>
              </View>
            ) : (
              <ScrollView keyboardShouldPersistTaps="handled" className="max-h-80">
                {results.map((place, index) => (
                  <PlaceRow
                    key={place.key}
                    place={place}
                    query={query}
                    divider={index > 0}
                    onPress={() => onSelectResult(place)}
                  />
                ))}
              </ScrollView>
            )}
          </ChromeSurface>
        </Animated.View>
      ) : null}
    </View>
  );
}
