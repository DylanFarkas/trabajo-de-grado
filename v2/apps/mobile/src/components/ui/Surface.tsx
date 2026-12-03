import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from "expo-glass-effect";
import { useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, Platform, View, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { useUniwind } from "uniwind";

/** Esquinas continuas (squircle) en iOS; Android las ignora. */
export const CONTINUOUS = Platform.OS === "ios" ? ({ borderCurve: "continuous" } as const) : null;

const GLASS_SUPPORTED = (() => {
  if (Platform.OS !== "ios") return false;
  try {
    return isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
  } catch {
    return false;
  }
})();

let reduceTransparency = false;
const listeners = new Set<(value: boolean) => void>();

if (GLASS_SUPPORTED) {
  void AccessibilityInfo.isReduceTransparencyEnabled().then((value) => {
    reduceTransparency = value;
    listeners.forEach((listener) => listener(value));
  });
  AccessibilityInfo.addEventListener("reduceTransparencyChanged", (value) => {
    reduceTransparency = value;
    listeners.forEach((listener) => listener(value));
  });
}

/**
 * `true` si esta superficie puede usar Liquid Glass: iOS 26 con la API
 * disponible y sin "Reducir transparencia". En Android siempre es `false`.
 */
export function useLiquidGlass() {
  const [reduced, setReduced] = useState(reduceTransparency);
  useEffect(() => {
    if (!GLASS_SUPPORTED) return;
    listeners.add(setReduced);
    return () => {
      listeners.delete(setReduced);
    };
  }, []);
  return GLASS_SUPPORTED && !reduced;
}

type Elevation = "float" | "raised" | "overlay" | "none";

const ELEVATION: Record<Elevation, string> = {
  float: "elev-float",
  raised: "elev-raised",
  overlay: "elev-overlay",
  none: "",
};

type ChromeSurfaceProps = Omit<ViewProps, "style"> & {
  children?: ReactNode;
  radius: number;
  elevation?: Elevation;
  /** Clases del contenedor exterior (posición, márgenes, tamaño). */
  className?: string;
  /** Clases del contenido (padding, flex). */
  contentClassName?: string;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  /** Interactiva: en Liquid Glass reacciona al toque. */
  interactive?: boolean;
};

/**
 * Superficie del cromo flotante sobre el mapa. En iOS 26 es Liquid Glass; en
 * Android (y con "Reducir transparencia") es una superficie opaca con borde
 * fino y sombra suave. La sombra va afuera y el recorte adentro, para que el
 * contenido respete las esquinas sin cortar la sombra.
 */
export function ChromeSurface({
  children,
  radius,
  elevation = "float",
  className = "",
  contentClassName = "",
  style,
  contentStyle,
  interactive = false,
  ...rest
}: ChromeSurfaceProps) {
  const glass = useLiquidGlass();
  const { theme } = useUniwind();
  const shape = { borderRadius: radius, ...CONTINUOUS };

  if (glass) {
    return (
      <View {...rest} className={className} style={[shape, style]}>
        <GlassView
          glassEffectStyle="regular"
          colorScheme={theme === "dark" ? "dark" : "light"}
          isInteractive={interactive}
          style={[shape, { overflow: "hidden" }]}
        >
          <View className={contentClassName} style={contentStyle}>
            {children}
          </View>
        </GlassView>
      </View>
    );
  }

  return (
    <View {...rest} className={`${ELEVATION[elevation]} ${className}`} style={[shape, style]}>
      <View
        className={`border border-chrome-border bg-chrome ${contentClassName}`}
        style={[shape, { overflow: "hidden" }, contentStyle]}
      >
        {children}
      </View>
    </View>
  );
}
