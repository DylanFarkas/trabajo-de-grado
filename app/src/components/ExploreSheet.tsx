import { Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { OfficialMark } from "@/components/OfficialMark";
import type { RouteSlot } from "@/components/RouteSheet";
import { SnapSheet } from "@/components/SnapSheet";
import { Button, type IconName } from "@/components/ui/Button";
import { PressableScale } from "@/components/ui/PressableScale";
import { Chip } from "@/components/ui/parts";
import { SheetHeader } from "@/components/ui/SheetHeader";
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

function ActionTile({
  icon,
  label,
  accessibilityLabel,
  accessibilityHint,
  onPress,
  className = "",
}: {
  icon: IconName;
  label: string;
  accessibilityLabel: string;
  accessibilityHint?: string;
  onPress: () => void;
  className?: string;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      haptic="tap"
      onPress={onPress}
      className={`h-16 min-w-0 flex-1 items-center justify-center rounded-2xl bg-fill px-2 ${className}`}
    >
      <Icon name={icon} size={20} colorClassName="accent-ink" />
      <Text className={`${T.subStrong} mt-1 text-ink`} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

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
            <View className="size-12 items-center justify-center rounded-2xl bg-ink">
              <Text className="text-[12px] font-extrabold text-on-ink" numberOfLines={1}>
                {(place.code || place.title).slice(0, 3)}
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
          toggleLabel="lugar"
          onClose={onClosePlace}
        />
      )}
    >
      {place.detail ? (
        <Chip
          label={place.detail}
          icon={/baño/i.test(place.detail) ? "wc" : "info-outline"}
          className="mb-4 self-start"
        />
      ) : null}

      <Button
        label="Cómo llegar"
        icon="near-me"
        accessibilityLabel={`Cómo llegar a ${place.title}`}
        onPress={() => onUsePlace("destination")}
      />
      <View className="mt-2.5 flex-row">
        <ActionTile
          icon="trip-origin"
          label="Ruta desde aquí"
          accessibilityLabel={`Salir desde ${place.title}`}
          accessibilityHint="Usa este lugar como punto de salida"
          onPress={() => onUsePlace("origin")}
        />
        {onOpenDetails ? (
          <ActionTile
            icon="info-outline"
            label="Detalles"
            accessibilityLabel={`Ver más detalles de ${place.title}`}
            onPress={onOpenDetails}
            className="ml-2.5"
          />
        ) : null}
      </View>
    </SnapSheet>
  );
}
