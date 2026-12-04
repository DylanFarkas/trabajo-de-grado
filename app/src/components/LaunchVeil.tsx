import { Image } from "expo-image";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

const BRAND = "#EB1D00";
const ICON_WIDTH = 76;
const ICON_HEIGHT = Math.round((ICON_WIDTH * 213) / 228);

/**
 * Copia en JS del splash nativo (mismo rojo y mismo icono, mismo tamaño). Al
 * montarse oculta el splash nativo sin que se note el cambio, y se funde cuando
 * el mapa ya pintó el campus. Así no hay salto de rojo a pantalla vacía.
 */
export function LaunchVeil({ visible, onHidden }: { visible: boolean; onHidden: () => void }) {
  const opacity = useSharedValue(1);
  const scale = useSharedValue(1);

  useEffect(() => {
    if (visible) return;
    opacity.set(
      withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) }, (finished) => {
        if (finished) runOnJS(onHidden)();
      }),
    );
    scale.set(withTiming(1.08, { duration: 420, easing: Easing.out(Easing.cubic) }));
  }, [visible, opacity, scale, onHidden]);

  const veilStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Animated.View
      pointerEvents={visible ? "auto" : "none"}
      accessibilityLabel="Cargando Rutas Univalle"
      onLayout={() => {
        void SplashScreen.hideAsync();
      }}
      style={[StyleSheet.absoluteFill, { zIndex: 100, backgroundColor: BRAND, alignItems: "center", justifyContent: "center" }, veilStyle]}
    >
      <Animated.View style={iconStyle}>
        <Image
          source={require("../../assets/images/splash-icon.png")}
          style={{ width: ICON_WIDTH, height: ICON_HEIGHT }}
          contentFit="contain"
          accessibilityIgnoresInvertColors
        />
      </Animated.View>
    </Animated.View>
  );
}
