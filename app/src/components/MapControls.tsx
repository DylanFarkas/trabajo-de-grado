import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import type { MapTheme, MapThemeMode } from "@/constants/mapTheme";

export const MAP_CONTROLS_WIDTH = 44;

const THEME_OPTIONS: {
  id: MapThemeMode;
  label: string;
  icon: "brightness-auto" | "light-mode" | "dark-mode";
}[] = [
  { id: "auto", label: "Automático", icon: "brightness-auto" },
  { id: "day", label: "Día", icon: "light-mode" },
  { id: "night", label: "Noche", icon: "dark-mode" },
];

type MapControlsProps = {
  top: number;
  view3d: boolean;
  onToggleView: () => void;
  locating?: boolean;
  onLocate?: () => void;
  themeMode?: MapThemeMode | null;
  theme?: MapTheme | null;
  themeBusy?: boolean;
  themeMenuOpen?: boolean;
  onThemeMenuOpenChange?: (open: boolean) => void;
  onThemeModeChange?: (mode: MapThemeMode) => void;
};

function Divider() {
  return <View className="mx-2.5 h-px bg-hairline" />;
}

/**
 * Controles del mapa agrupados en una sola cápsula vertical, como Apple Maps:
 * ubicarme, 2D/3D y tema. El menú de tema se abre junto a su botón.
 */
export function MapControls({
  top,
  view3d,
  onToggleView,
  locating = false,
  onLocate,
  themeMode = null,
  theme = null,
  themeBusy = false,
  themeMenuOpen = false,
  onThemeMenuOpenChange,
  onThemeModeChange,
}: MapControlsProps) {
  const night = theme === "night";
  const showTheme = Boolean(themeMode && onThemeModeChange);

  return (
    <View className="absolute right-4 z-20 items-end" style={{ top }} pointerEvents="box-none">
      <View className="w-11 overflow-hidden rounded-[22px] bg-elevated shadow-[0_6px_20px_rgba(17,17,17,0.14)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
        {onLocate ? (
          <>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Detectar mi ubicación"
              accessibilityState={{ busy: locating }}
              disabled={locating}
              onPress={onLocate}
              haptic="tap"
              scaleTo={0.9}
              className="h-11 items-center justify-center"
            >
              {locating ? (
                <ActivityIndicator size="small" colorClassName="accent-route" />
              ) : (
                <Icon name="near-me" size={20} colorClassName="accent-route" />
              )}
            </PressableScale>
            <Divider />
          </>
        ) : null}

        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={view3d ? "Cambiar a vista 2D" : "Cambiar a vista 3D"}
          onPress={onToggleView}
          haptic="select"
          scaleTo={0.9}
          className="h-11 items-center justify-center"
        >
          <Text className="text-[13px] font-extrabold tracking-[0.3px] text-ink">{view3d ? "3D" : "2D"}</Text>
        </PressableScale>

        {showTheme ? (
          <>
            <Divider />
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`Tema del mapa: ${
                THEME_OPTIONS.find((option) => option.id === themeMode)?.label ?? ""
              }${themeMode === "auto" ? (night ? ", ahora noche" : ", ahora día") : ""}`}
              accessibilityState={{ expanded: themeMenuOpen, busy: themeBusy }}
              disabled={themeBusy}
              onPress={() => onThemeMenuOpenChange?.(!themeMenuOpen)}
              scaleTo={0.9}
              className={`h-11 items-center justify-center ${themeMenuOpen ? "bg-fill" : ""}`}
            >
              {themeBusy ? (
                <ActivityIndicator size="small" colorClassName="accent-ink" />
              ) : (
                <View>
                  <Icon
                    name={night ? "dark-mode" : "light-mode"}
                    size={20}
                    colorClassName="accent-ink dark:accent-[#f5d58a]"
                  />
                  {themeMode === "auto" ? (
                    <View className="absolute -bottom-1 -right-1.5 size-3.5 items-center justify-center rounded-full border-[1.5px] border-elevated bg-ink">
                      <Text className="text-[7px] font-extrabold text-on-ink">A</Text>
                    </View>
                  ) : null}
                </View>
              )}
            </PressableScale>
          </>
        ) : null}
      </View>

      {showTheme && themeMenuOpen ? (
        <View
          className="mt-2 w-52 overflow-hidden rounded-[20px] bg-elevated p-1.5 shadow-[0_12px_28px_rgba(17,17,17,0.18)] dark:shadow-[0_12px_28px_rgba(0,0,0,0.55)]"
          style={{ transformOrigin: "top right" }}
          accessibilityRole="menu"
        >
          {THEME_OPTIONS.map((option) => {
            const on = themeMode === option.id;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: on }}
                accessibilityLabel={option.label}
                onPress={() => {
                  onThemeMenuOpenChange?.(false);
                  if (!on) onThemeModeChange?.(option.id);
                }}
                className={`h-11 flex-row items-center rounded-[14px] px-3 active:bg-fill ${on ? "bg-fill" : ""}`}
              >
                <Icon name={option.icon} size={18} colorClassName="accent-ink-2" />
                <Text className="ml-2.5 flex-1 text-[15px] font-semibold text-ink">{option.label}</Text>
                {on ? <Icon name="check" size={18} colorClassName="accent-ink" /> : null}
              </Pressable>
            );
          })}
          <Text className="px-3 pb-1.5 pt-1.5 font-sans text-[11px] leading-4 text-muted">
            Automático: noche de 6:15 p. m. a 5:45 a. m.
          </Text>
        </View>
      ) : null}
    </View>
  );
}
