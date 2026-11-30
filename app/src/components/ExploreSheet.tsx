import { Text, View } from "react-native";

import { OfficialMark } from "@/components/OfficialMark";
import type { RouteSlot } from "@/components/RouteSheet";
import { SnapSheet } from "@/components/SnapSheet";
import { ActionTile, Chip } from "@/components/ui/parts";
import { SheetHeader } from "@/components/ui/SheetHeader";
import { CONTINUOUS } from "@/components/ui/Surface";
import { T } from "@/components/ui/type";

export type PlacePreview = {
  title: string;
  subtitle: string | null;
  code: string | null;
  categories: string[];
  detail: string | null;
  official: boolean | null;
};

type ExploreSheetProps = {
  bottomOffset: number;
  maxHeight: number;
  place: PlacePreview;
  onClosePlace: () => void;
  onUsePlace: (slot: RouteSlot) => void;
  onOpenDetails?: () => void;
  onHeight?: (height: number) => void;
  visible?: boolean;
  onExited?: () => void;
};

export function ExploreSheet({
  bottomOffset,
  maxHeight,
  place,
  onClosePlace,
  onUsePlace,
  onOpenDetails,
  onHeight,
  visible,
  onExited,
}: ExploreSheetProps) {
  const meta = [place.subtitle, place.categories.join(" · ")].filter(Boolean).join(" · ") || "Campus";

  return (
    <SnapSheet
      bottomOffset={bottomOffset}
      maxHeight={maxHeight}
      onHeight={onHeight}
      visible={visible}
      onExited={onExited}
      header={({ expanded, toggle }) => (
        <SheetHeader
          size="context"
          title={place.title}
          leading={
            <View
              className="h-12 min-w-12 items-center justify-center bg-fill px-1.5"
              style={{ borderRadius: 16, ...CONTINUOUS }}
            >
              <Text className="text-[13px] font-bold text-ink" numberOfLines={1}>
                {(place.code || place.title).slice(0, 4)}
              </Text>
            </View>
          }
          subtitle={
            <View className="flex-row items-center">
              <Text className={`${T.sub} min-w-0 shrink text-muted`} numberOfLines={1}>
                {meta}
              </Text>
              {place.official != null ? (
                <>
                  <View className="mx-1.5 size-0.75 rounded-full bg-faint" />
                  <OfficialMark official={place.official} />
                </>
              ) : null}
            </View>
          }
          expanded={expanded}
          onToggle={toggle}
          onClose={onClosePlace}
          closeLabel="Cerrar lugar"
        />
      )}
    >
      {place.detail ? (
        <Chip
          label={place.detail}
          icon={/baño/i.test(place.detail) ? "wc" : "info-outline"}
          className="mb-3 self-start"
        />
      ) : null}

      <View className="flex-row">
        <ActionTile
          primary
          icon="near-me"
          label="Cómo llegar"
          accessibilityLabel={`Cómo llegar a ${place.title}`}
          onPress={() => onUsePlace("destination")}
        />
        <ActionTile
          icon="trip-origin"
          label="Desde aquí"
          accessibilityLabel={`Salir desde ${place.title}`}
          accessibilityHint="Usa este lugar como punto de salida"
          onPress={() => onUsePlace("origin")}
          className="ml-2"
        />
        {onOpenDetails ? (
          <ActionTile
            icon="info-outline"
            label="Detalles"
            accessibilityLabel={`Ver más detalles de ${place.title}`}
            onPress={onOpenDetails}
            className="ml-2"
          />
        ) : null}
      </View>
    </SnapSheet>
  );
}
