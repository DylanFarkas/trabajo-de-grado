import type { ComponentRef, Ref } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import { Icon } from "@/components/Icon";
import { OfficialMark } from "@/components/OfficialMark";
import { T } from "@/components/ui/type";
import type { CampusDestination } from "@/destinations";

type MapHeaderProps = {
  topInset: number;
  status?: string;
  showSearch?: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  results: CampusDestination[];
  onSelectResult: (place: CampusDestination) => void;
  placeholder: string;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
};

export const MAP_HEADER_HEIGHT = 52;

export function MapHeader({
  topInset,
  status,
  showSearch = true,
  query,
  onQueryChange,
  results,
  onSelectResult,
  placeholder,
  inputRef,
}: MapHeaderProps) {
  const loading = Boolean(status);
  const showResults = showSearch && query.trim().length > 0;

  if (!showSearch && !loading) return null;

  return (
    <View
      className="absolute left-4 right-4 z-40"
      style={{ top: topInset + 8 }}
      pointerEvents="box-none"
    >
      {showSearch ? (
        <View
          className="min-w-0 flex-row items-center overflow-hidden rounded-full bg-elevated pl-1.5 pr-2 shadow-[0_6px_20px_rgba(17,17,17,0.14)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
          style={{ height: MAP_HEADER_HEIGHT }}
        >
          <View
            className="mr-3 size-10 items-center justify-center rounded-full bg-black"
            accessibilityLabel="Universidad del Valle"
          >
            <Text className="text-[12px] font-extrabold tracking-[0.4px] text-on-brand">UV</Text>
          </View>
          <TextInput
            ref={inputRef}
            value={query}
            onChangeText={onQueryChange}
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
          />
          {query.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Borrar búsqueda"
              hitSlop={10}
              onPress={() => onQueryChange("")}
              className="size-7 items-center justify-center rounded-full bg-fill active:opacity-70"
            >
              <Icon name="close" size={15} colorClassName="accent-ink-2" />
            </Pressable>
          ) : (
            <View className="mr-1.5">
              <Icon name="search" size={21} colorClassName="accent-muted" />
            </View>
          )}
        </View>
      ) : null}

      {loading && !showResults ? (
        <View className="mt-2.5 flex-row items-center self-center rounded-full bg-elevated px-3.5 py-2 shadow-[0_6px_16px_rgba(17,17,17,0.1)] dark:shadow-[0_6px_16px_rgba(0,0,0,0.45)]">
          <ActivityIndicator size="small" colorClassName="accent-ink" />
          <Text className={`${T.subStrong} ml-2 text-ink`}>{status}</Text>
        </View>
      ) : null}

      {showResults ? (
        <View className="mt-2 overflow-hidden rounded-3xl bg-elevated py-1.5 shadow-[0_16px_36px_rgba(17,17,17,0.16)] dark:shadow-[0_16px_36px_rgba(0,0,0,0.5)]">
          {results.length === 0 ? (
            <View className="flex-row items-center px-4 py-3.5">
              <Icon name="search-off" size={18} colorClassName="accent-muted" />
              <Text className={`${T.body} ml-2.5 text-ink-2`}>No hay lugares con ese nombre</Text>
            </View>
          ) : (
            <ScrollView keyboardShouldPersistTaps="handled" className="max-h-80">
              {results.map((place, index) => (
                <Pressable
                  key={place.key}
                  accessibilityRole="button"
                  accessibilityLabel={
                    place.official == null
                      ? place.title
                      : `${place.title}. ${place.official ? "Sitio oficial" : "Sitio no oficial"}`
                  }
                  onPress={() => onSelectResult(place)}
                  className="px-1.5"
                >
                  {({ pressed }) => (
                    <View className={`w-full flex-row items-center rounded-[18px] px-2.5 ${pressed ? "bg-fill" : ""}`}>
                      <View className="mr-3 size-10 items-center justify-center rounded-xl bg-ink">
                        <Text className="text-[11px] font-extrabold text-on-ink" numberOfLines={1}>
                          {place.badge ?? place.title.slice(0, 1)}
                        </Text>
                      </View>
                      <View
                        className={`min-w-0 flex-1 flex-row items-center py-3 ${
                          index > 0 && !pressed ? "border-t border-hairline" : "border-t border-transparent"
                        }`}
                      >
                        <View className="min-w-0 flex-1">
                          <Text className="text-[15px] font-semibold text-ink" numberOfLines={1}>
                            {place.title}
                          </Text>
                          <Text className={`${T.sub} mt-0.5 text-muted`} numberOfLines={1}>
                            {place.categories[0] ?? "Campus"}
                          </Text>
                        </View>
                        <OfficialMark official={place.official} compact className="ml-2 shrink-0" />
                      </View>
                    </View>
                  )}
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>
      ) : null}
    </View>
  );
}
