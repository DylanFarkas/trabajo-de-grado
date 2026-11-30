import { useEffect } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import Animated, {
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { Icon, type IconName } from "@/components/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { ChromeSurface, CONTINUOUS } from "@/components/ui/Surface";
import { T } from "@/components/ui/type";
import type { MapTheme, MapThemeMode } from "@/constants/mapTheme";

export const MAP_CONTROLS_WIDTH = 44;

const THEME_OPTIONS: { id: MapThemeMode; label: string; icon: IconName }[] = [
  { id: "auto", label: "Automático", icon: "brightness-auto" },
  { id: "day", label: "Día", icon: "light-mode" },
  { id: "night", label: "Noche", icon: "dark-mode" },
];

/** El menú crece desde el botón que lo abrió (esquina superior derecha). */
function menuEnter() {
  "worklet";
  return {
    initialValues: { opacity: 0, transform: [{ scale: 0.9 }] },
    animations: {
      opacity: withTiming(1, { duration: 140 }),
      transform: [{ scale: withSpring(1, { damping: 22, stiffness: 320, mass: 0.7 }) }],
    },
  };
}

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
  /** Mientras se busca, la cápsula se aparta hacia la derecha para no quedar debajo de las sugerencias. */
  hidden?: boolean;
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
  hidden = false,
}: MapControlsProps) {
  const night = theme === "night";
  const showTheme = Boolean(themeMode && onThemeModeChange);
  const away = useSharedValue(hidden ? 1 : 0);

  useEffect(() => {
    away.set(withSpring(hidden ? 1 : 0, { damping: 24, stiffness: 280, mass: 0.8 }));
    if (hidden && themeMenuOpen) onThemeMenuOpenChange?.(false);
  }, [hidden, away, themeMenuOpen, onThemeMenuOpenChange]);

  // Solo se desliza (sin fundido) para no romper el vidrio de iOS 26.
  const awayStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: away.get() * (MAP_CONTROLS_WIDTH + 28) }],
  }));

  return (
    <Animated.View
      className="absolute right-4 z-20 items-end"
      style={[{ top }, awayStyle]}
      pointerEvents={hidden ? "none" : "box-none"}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
    >
      <ChromeSurface radius={22} elevation="float" style={{ width: MAP_CONTROLS_WIDTH }}>
        {onLocate ? (
          <>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Detectar mi ubicación"
              accessibilityState={{ busy: locating }}
              disabled={locating}
              onPress={onLocate}
              haptic="tap"
              scaleTo={0.88}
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
          scaleTo={0.88}
          className="h-11 items-center justify-center"
        >
          <Text className="text-[13px] font-bold tracking-[0.2px] text-ink" maxFontSizeMultiplier={1.2}>
            {view3d ? "3D" : "2D"}
          </Text>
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
              haptic="select"
              scaleTo={0.88}
              className={`h-11 items-center justify-center ${themeMenuOpen ? "bg-fill" : ""}`}
            >
              {themeBusy ? (
                <ActivityIndicator size="small" colorClassName="accent-ink" />
              ) : (
                <View>
                  <Icon
                    name={night ? "dark-mode" : "light-mode"}
                    size={20}
                    filled={night}
                    colorClassName="accent-ink dark:accent-warning"
                  />
                  {themeMode === "auto" ? (
                    <View className="absolute -bottom-1 -right-1.5 size-3.5 items-center justify-center rounded-full border-[1.5px] border-chrome bg-ink">
                      <Text className="text-[7px] font-bold text-on-ink" maxFontSizeMultiplier={1}>
                        A
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}
            </PressableScale>
          </>
        ) : null}
      </ChromeSurface>

      {showTheme && themeMenuOpen ? (
        <Animated.View
          entering={menuEnter}
          exiting={FadeOut.duration(120)}
          className="mt-2"
          style={{ transformOrigin: "top right" }}
          accessibilityRole="menu"
        >
          <ChromeSurface radius={20} elevation="overlay" style={{ width: 208 }} contentClassName="p-1.5">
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
                  className={`h-11 flex-row items-center px-3 active:bg-fill ${on ? "bg-fill" : ""}`}
                  style={{ borderRadius: 14, ...CONTINUOUS }}
                >
                  <Icon name={option.icon} size={18} colorClassName="accent-ink-2" />
                  <Text className={`${T.bodyStrong} ml-2.5 flex-1 text-ink`}>{option.label}</Text>
                  {on ? <Icon name="check" size={17} colorClassName="accent-ink" weight="semibold" /> : null}
                </Pressable>
              );
            })}
            <Text className={`${T.caption} px-3 pb-1.5 pt-1.5 text-muted`}>
              Automático: noche de 6:15 p. m. a 5:45 a. m.
            </Text>
          </ChromeSurface>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}
