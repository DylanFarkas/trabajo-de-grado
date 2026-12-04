import { Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { Button } from "@/components/ui/Button";
import { T } from "@/components/ui/type";

/** El mapa no pudo cargar (sin red o sin el motor del mapa). */
export function MapErrorState({ onRetry, topInset }: { onRetry: () => void; topInset: number }) {
  return (
    <View
      className="absolute inset-0 z-40 items-center justify-center bg-backdrop px-10"
      style={{ paddingTop: topInset }}
      accessibilityRole="alert"
    >
      <View className="size-16 items-center justify-center rounded-full bg-surface">
        <Icon name="wifi-off" size={28} colorClassName="accent-ink-2" />
      </View>
      <Text className={`${T.title2} mt-5 text-center text-ink`}>No pudimos cargar el mapa</Text>
      <Text className={`${T.body} mt-2 text-center text-muted`}>
        Revisa tu conexión a internet e inténtalo de nuevo. El mapa necesita red para descargar el plano del campus.
      </Text>
      <Button label="Reintentar" icon="refresh" onPress={onRetry} className="mt-7 self-stretch" />
    </View>
  );
}
