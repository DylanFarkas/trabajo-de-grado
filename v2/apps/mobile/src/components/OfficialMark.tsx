import { Text, View } from "react-native";

import { Icon } from "@/components/Icon";

/**
 * Estrella llena si el lugar es oficial; solo el contorno si no lo es.
 * `compact` deja solo la estrella (listas densas).
 */
export function OfficialMark({
  official,
  compact = false,
  className,
}: {
  official: boolean | null;
  compact?: boolean;
  className?: string;
}) {
  if (official == null) return null;
  return (
    <View
      accessibilityLabel={official ? "Sitio oficial" : "Sitio no oficial"}
      className={`flex-row items-center ${className ?? ""}`}
    >
      <Icon
        name={official ? "star" : "star-border"}
        size={compact ? 16 : 14}
        colorClassName={official ? "accent-brand" : "accent-faint"}
      />
      {compact ? null : (
        <Text className={`ml-1 text-[13px] ${official ? "font-semibold text-ink-2" : "font-sans text-muted"}`}>
          {official ? "Oficial" : "No oficial"}
        </Text>
      )}
    </View>
  );
}
