import { useEffect, useState } from "react";
import { Platform, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import type { EdgeInsets } from "react-native-safe-area-context";

import { Icon, type IconName } from "@/components/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { ChromeSurface } from "@/components/ui/Surface";
import { T } from "@/components/ui/type";
import { hapticSelect } from "@/haptics";
import type { MapPanel } from "@/map-panel";

/** Geometría del cromo flotante. Los sheets y la cámara del mapa la usan. */
export const TAB_BAR_HEIGHT = 64;
export const TAB_BAR_SIDE = 16;
export const SHEET_SIDE = 10;
export const SHEET_GAP = 8;
const TAB_BAR_MAX_WIDTH = 440;
const INDICATOR_INSET = 6;

/** Distancia del borde inferior de la pantalla a la barra. */
export function tabBarBottom(insets: EdgeInsets) {
  return Platform.OS === "ios" ? Math.max(insets.bottom - 12, 12) : insets.bottom + 10;
}

/** Alto total que ocupa la barra flotante desde el borde inferior. */
export function floatingTabBarZone(insets: EdgeInsets) {
  return tabBarBottom(insets) + TAB_BAR_HEIGHT;
}

const TABS: { id: MapPanel; label: string; icon: IconName }[] = [
  { id: "map", label: "Mapa", icon: "map" },
  { id: "tours", label: "Recorridos", icon: "route" },
  { id: "assistant", label: "Asistente", icon: "auto-awesome" },
  { id: "reports", label: "Reportes", icon: "flag" },
];

const SPRING = { damping: 24, stiffness: 300, mass: 0.8 } as const;

/**
 * Barra de pestañas en cápsula flotante sobre el mapa. Un indicador se desliza
 * hasta la pestaña activa. `hidden` la baja fuera de la pantalla (modo reporte,
 * teclado abierto) sin fundidos, para no romper el material de vidrio.
 */
export function HomeTabs({
  tab,
  onSelect,
  insets,
  hidden = false,
}: {
  tab: MapPanel;
  onSelect: (next: MapPanel) => void;
  insets: EdgeInsets;
  hidden?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    TABS.findIndex((item) => item.id === tab),
  );
  const slot = width > 0 ? (width - INDICATOR_INSET * 2) / TABS.length : 0;
  const bottom = tabBarBottom(insets);

  const indicatorX = useSharedValue(0);
  const indicatorReady = useSharedValue(0);
  const offscreen = useSharedValue(hidden ? 1 : 0);

  useEffect(() => {
    if (slot <= 0) return;
    const target = index * slot;
    if (indicatorReady.get() === 0) {
      indicatorX.set(target);
      indicatorReady.set(1);
    } else {
      indicatorX.set(withSpring(target, SPRING));
    }
  }, [index, slot, indicatorX, indicatorReady]);

  useEffect(() => {
    offscreen.set(withSpring(hidden ? 1 : 0, { damping: 26, stiffness: 260, mass: 0.9 }));
  }, [hidden, offscreen]);

  const travel = TAB_BAR_HEIGHT + bottom + 24;
  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: offscreen.get() * travel }],
  }));
  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: indicatorReady.get(),
    transform: [{ translateX: indicatorX.get() }],
  }));

  return (
    <Animated.View
      pointerEvents={hidden ? "none" : "box-none"}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
      style={[
        {
          position: "absolute",
          left: TAB_BAR_SIDE,
          right: TAB_BAR_SIDE,
          bottom,
          zIndex: 50,
          alignItems: "center",
        },
        barStyle,
      ]}
    >
      <ChromeSurface
        radius={TAB_BAR_HEIGHT / 2}
        elevation="raised"
        style={{ width: "100%", maxWidth: TAB_BAR_MAX_WIDTH }}
        contentStyle={{ height: TAB_BAR_HEIGHT }}
        contentClassName="flex-row items-center"
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        accessibilityRole="tablist"
      >
        {slot > 0 ? (
          <Animated.View
            pointerEvents="none"
            className="absolute bg-fill"
            style={[
              {
                left: INDICATOR_INSET,
                top: INDICATOR_INSET,
                bottom: INDICATOR_INSET,
                width: slot,
                borderRadius: (TAB_BAR_HEIGHT - INDICATOR_INSET * 2) / 2,
              },
              indicatorStyle,
            ]}
          />
        ) : null}
        <View className="flex-1 flex-row" style={{ paddingHorizontal: INDICATOR_INSET }}>
          {TABS.map((item) => {
            const active = tab === item.id;
            return (
              <PressableScale
                key={item.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={item.label}
                onPress={() => {
                  if (!active) hapticSelect();
                  onSelect(item.id);
                }}
                scaleTo={0.92}
                className="flex-1 items-center justify-center"
                style={{ height: TAB_BAR_HEIGHT - INDICATOR_INSET * 2 }}
              >
                <Icon
                  name={item.icon}
                  size={22}
                  filled={active}
                  colorClassName={active ? "accent-ink" : "accent-muted"}
                />
                <Text
                  className={`${T.micro} mt-0.5 ${active ? "text-ink" : "text-muted"}`}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.2}
                >
                  {item.label}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      </ChromeSurface>
    </Animated.View>
  );
}
