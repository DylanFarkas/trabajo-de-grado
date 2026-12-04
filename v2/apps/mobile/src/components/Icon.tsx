import { SymbolView, type SymbolWeight } from "expo-symbols";
import type { ColorValue, StyleProp, ViewStyle } from "react-native";
import { Platform, Text, View } from "react-native";
import { withUniwind } from "uniwind";

import { GLYPHS } from "@/components/icons/glyphs";
import { ICONS, type IconDef, type IconName } from "@/components/icons/registry";

export type { IconName };

/** Fuentes de Material Symbols que carga `_layout.tsx` en Android. */
export const ANDROID_ICON_FONT = "MaterialSymbols_500Medium";
export const ANDROID_ICON_FONT_FILLED = "MaterialSymbols_500Medium_Filled";

type BaseIconProps = {
  name: IconName;
  size?: number;
  color?: ColorValue;
  /** Variante rellena (estado activo de pestañas y segmentos). */
  filled?: boolean;
  /** Solo iOS: grosor del trazo del SF Symbol. */
  weight?: SymbolWeight;
  style?: StyleProp<ViewStyle>;
};

function BaseIcon({ name, size = 24, color, filled = false, weight = "medium", style }: BaseIconProps) {
  const def: IconDef = ICONS[name];

  if (Platform.OS === "ios") {
    return (
      <SymbolView
        name={(filled && def.iosFill) || def.ios}
        size={size}
        tintColor={color}
        weight={weight}
        resizeMode="scaleAspectFit"
        style={[{ width: size, height: size }, style]}
        accessible={false}
      />
    );
  }

  const glyph = GLYPHS[def.android];
  return (
    <View
      style={[{ width: size, height: size, alignItems: "center", justifyContent: "center" }, style]}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Text
        allowFontScaling={false}
        style={{
          fontFamily: filled || def.fill ? ANDROID_ICON_FONT_FILLED : ANDROID_ICON_FONT,
          fontSize: size,
          lineHeight: size,
          color,
          includeFontPadding: false,
          textAlignVertical: "center",
        }}
      >
        {glyph ? String.fromCharCode(glyph) : ""}
      </Text>
    </View>
  );
}

/**
 * Icono de la app: SF Symbols en iOS y Material Symbols en Android.
 * El color va con `colorClassName` (`accent-*`, `dark:accent-*`).
 */
export const Icon = withUniwind(BaseIcon);
