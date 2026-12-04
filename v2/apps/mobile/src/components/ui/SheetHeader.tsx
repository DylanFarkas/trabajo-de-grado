import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { IconButton } from "@/components/ui/Button";
import { T } from "@/components/ui/type";

/**
 * Cabecera común de los sheets: título, subtítulo y, si aplica, la X de cerrar.
 * Recoger o desplegar se hace arrastrando, tocando el asa o el título: no hace
 * falta un botón extra que compita con el contenido.
 */
export function SheetHeader({
  title,
  subtitle,
  eyebrow,
  leading,
  size = "root",
  onToggle,
  onClose,
  closeLabel = "Cerrar",
  onBack,
  backLabel = "Volver",
  titleLines = 2,
  toggleDisabled = false,
}: {
  title: string;
  subtitle?: ReactNode;
  eyebrow?: string;
  leading?: ReactNode;
  /** `root` para pestañas (22 pt), `context` para un lugar o una ruta (20 pt). */
  size?: "root" | "context";
  expanded?: boolean;
  onToggle: () => void;
  /** Ya no se usa: el asa del sheet tiene su propia etiqueta de accesibilidad. */
  toggleLabel?: string;
  onClose?: () => void;
  closeLabel?: string;
  onBack?: () => void;
  backLabel?: string;
  titleLines?: number;
  /** Deshabilita recoger y cerrar (p. ej. mientras el asistente responde). */
  toggleDisabled?: boolean;
}) {
  return (
    <View className="flex-row items-start pb-3">
      {onBack ? (
        <IconButton icon="arrow-back" accessibilityLabel={backLabel} onPress={onBack} className="-ml-1 mr-2.5 mt-0.5" />
      ) : null}
      {leading ? <View className="mr-3">{leading}</View> : null}
      <Pressable
        accessible={false}
        onPress={toggleDisabled ? undefined : onToggle}
        className="mr-2 min-w-0 flex-1"
      >
        {eyebrow ? <Text className={`${T.subStrong} mb-0.5 text-muted`}>{eyebrow}</Text> : null}
        <Text
          className={`${size === "root" ? T.title : T.title2} text-ink`}
          numberOfLines={titleLines}
          accessibilityRole="header"
        >
          {title}
        </Text>
        {typeof subtitle === "string" ? (
          <Text className={`${T.sub} mt-1 text-muted`} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : subtitle ? (
          <View className="mt-1">{subtitle}</View>
        ) : null}
      </Pressable>
      {onClose ? (
        <IconButton
          icon="close"
          size="sm"
          accessibilityLabel={closeLabel}
          onPress={onClose}
          disabled={toggleDisabled}
          className="mt-0.5"
        />
      ) : null}
    </View>
  );
}
