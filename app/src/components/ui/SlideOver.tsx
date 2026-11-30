import { router, useFocusEffect } from "expo-router";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { BackHandler, Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

/** Entrar un poco más lento que salir: llegar se aprecia, irse debe ser inmediato. */
export const OPEN_MS = 260;
const CLOSE_MS = 190;
/**
 * Curvas "enfatizadas" de Material 3: al entrar casi todo el recorrido ocurre
 * al principio (se siente inmediato) y frena con suavidad; al salir arranca
 * suave y acelera hasta irse.
 */
const ENTER_EASE = Easing.bezier(0.05, 0.7, 0.1, 1);
const EXIT_EASE = Easing.bezier(0.3, 0, 0.8, 0.15);
/** Oscurece el mapa detrás de la ficha para separar los planos. */
const SCRIM_OPACITY = 0.18;

type CloseFn = (after?: () => void) => void;

const SlideOverContext = createContext<CloseFn | null>(null);
/** `true` cuando la entrada terminó (para cargar datos sin cortar la animación). */
const SlideOverOpenedContext = createContext(true);

export function useSlideOverOpened() {
  return useContext(SlideOverOpenedContext);
}

/**
 * Cierra la pantalla con su animación de salida. `after` corre cuando ya se
 * fue (p. ej. armar la ruta en el mapa). Fuera de un `SlideOver` hace un
 * `router.back()` normal.
 */
export function useSlideOverClose(): CloseFn {
  const close = useContext(SlideOverContext);
  return (
    close ??
    ((after) => {
      if (router.canGoBack()) router.back();
      after?.();
    })
  );
}

/**
 * Pantalla que entra deslizándose desde la derecha sobre el mapa y sale igual,
 * con duraciones propias (la transición nativa de Android no se puede acelerar).
 * Solo en Android: en iOS la ruta usa el push nativo, con su gesto de volver.
 */
export function SlideOver({ children }: { children: ReactNode }) {
  const enabled = Platform.OS === "android";
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(enabled ? 0 : 1);
  const closing = useRef(false);
  // Mientras se mueve, el panel se pinta como una textura de GPU: Android solo
  // la desplaza en cada frame en vez de redibujar todo el contenido.
  const [moving, setMoving] = useState(enabled);
  const [opened, setOpened] = useState(!enabled);

  useEffect(() => {
    if (!enabled) return;
    const settled = () => {
      setMoving(false);
      setOpened(true);
    };
    progress.set(
      withTiming(1, { duration: reduceMotion ? 160 : OPEN_MS, easing: ENTER_EASE }, (finished) => {
        if (finished) scheduleOnRN(settled);
      }),
    );
  }, [enabled, progress, reduceMotion]);

  const close = useCallback<CloseFn>(
    (after) => {
      if (closing.current) return;
      closing.current = true;
      const finish = () => {
        if (router.canGoBack()) router.back();
        after?.();
      };
      if (!enabled) {
        finish();
        return;
      }
      setMoving(true);
      progress.set(
        withTiming(0, { duration: reduceMotion ? 140 : CLOSE_MS, easing: EXIT_EASE }, (finished) => {
          if (finished) scheduleOnRN(finish);
        }),
      );
    },
    [enabled, progress, reduceMotion],
  );

  // El atrás del sistema (botón o gesto) también sale con la animación.
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        close();
        return true;
      });
      return () => subscription.remove();
    }, [enabled, close]),
  );

  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.get() * SCRIM_OPACITY }));
  const panelStyle = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: progress.get() }
      : { transform: [{ translateX: (1 - progress.get()) * width }] },
  );

  if (!enabled) {
    return <SlideOverContext.Provider value={close}>{children}</SlideOverContext.Provider>;
  }

  return (
    <SlideOverContext.Provider value={close}>
      <SlideOverOpenedContext.Provider value={opened}>
        <View style={StyleSheet.absoluteFill}>
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { backgroundColor: "#000" }, scrimStyle]}
          />
          <Animated.View
            collapsable={false}
            renderToHardwareTextureAndroid={moving}
            style={[StyleSheet.absoluteFill, { backgroundColor: "#ffffff" }, panelStyle]}
          >
            {children}
            {/* Borde fino a la izquierda: separa la ficha del mapa sin una sombra costosa. */}
            <View pointerEvents="none" style={styles.edge} />
          </Animated.View>
        </View>
      </SlideOverOpenedContext.Provider>
    </SlideOverContext.Provider>
  );
}

const styles = StyleSheet.create({
  edge: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    width: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(17,17,17,0.12)",
  },
});
