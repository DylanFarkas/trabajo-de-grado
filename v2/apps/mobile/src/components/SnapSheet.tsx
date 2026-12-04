import { GlassView } from "expo-glass-effect";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type AccessibilityActionEvent,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  ReduceMotion,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useUniwind } from "uniwind";

import { SHEET_SIDE } from "@/components/HomeTabs";
import { CONTINUOUS, useLiquidGlass } from "@/components/ui/Surface";
import { hapticSnap } from "@/haptics";

/** Ajuste sin rebote: cambios de altura y encajes lentos. */
const SPRING = {
  damping: 30,
  stiffness: 300,
  mass: 0.9,
  overshootClamping: true,
} as const;

/** Tras un flick el sheet conserva el impulso y rebota apenas (ratio ≈ 0,8). */
const FLICK_SPRING = {
  damping: 26,
  stiffness: 320,
  mass: 0.9,
} as const;

const ENTER_SPRING = {
  damping: 30,
  stiffness: 240,
  mass: 0.9,
  overshootClamping: true,
} as const;

/** Con "reducir movimiento" el sheet aparece y se va con un fundido, sin deslizarse. */
const FADE = { duration: 200, reduceMotion: ReduceMotion.Never } as const;

const RADIUS = 28;
/** Margen extra para que el sheet salga por completo de la pantalla al ocultarse. */
const EXIT_EXTRA = 32;
const FLICK_VELOCITY = 700;
/** Desaceleración del impulso (Apple usa ~0,998 por ms). */
const DECELERATION = 0.998;
/** Resistencia del borde elástico: más bajo, más duro. */
const RUBBER = 0.55;
const RUBBER_DIMENSION = 140;
/** Espera tras el último cambio de altura antes de avisar al mapa. */
const HEIGHT_SETTLE_MS = 90;

export function useSheetPresence(active: boolean) {
  const [mounted, setMounted] = useState(active);

  useEffect(() => {
    if (active) setMounted(true);
  }, [active]);

  const onExited = useCallback(() => {
    if (!active) setMounted(false);
  }, [active]);

  return { mounted: active || mounted, visible: active, onExited };
}

export type SnapSheetRender = {
  expanded: boolean;
  toggle: () => void;
};

type SnapSheetProps = {
  bottomOffset: number;
  /** Distancia extra que recorre al salir. Por defecto, `bottomOffset`. */
  exitOffset?: number;
  maxHeight: number;
  onHeight?: (height: number) => void;
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  header: ReactNode | ((ctx: SnapSheetRender) => ReactNode);
  children: ReactNode;
  absolute?: boolean;
  visible?: boolean;
  onExited?: () => void;
  fill?: boolean;
  /** Bloquea arrastrar y recoger (p. ej. mientras el asistente responde). */
  toggleDisabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

function snapHeight(
  expanded: boolean,
  headerHeight: number,
  bodyHeight: number,
  maxHeight: number,
  fill: boolean,
) {
  if (headerHeight <= 0) return 0;
  if (!expanded) return headerHeight;
  if (fill) return maxHeight;
  return Math.min(maxHeight, headerHeight + Math.max(bodyHeight, 0));
}

/** Borde elástico: pasado el límite, cada píxel de arrastre mueve cada vez menos. */
function rubberBand(value: number, min: number, max: number) {
  "worklet";
  const band = (over: number) => (1 - 1 / ((over * RUBBER) / RUBBER_DIMENSION + 1)) * RUBBER_DIMENSION;
  if (value < min) return min - band(min - value);
  if (value > max) return max + band(value - max);
  return value;
}

/**
 * Sheet flotante sobre el mapa con dos alturas: solo la cabecera, o la cabecera
 * más el contenido. Se arrastra desde la cabecera; al soltar proyecta el impulso
 * para elegir la altura, rebota apenas tras un flick y da un toque háptico al
 * encajar. En iOS 26 es Liquid Glass; en Android, una tarjeta opaca.
 */
export function SnapSheet({
  bottomOffset,
  exitOffset,
  maxHeight,
  onHeight,
  expanded: expandedProp,
  defaultExpanded = true,
  onExpandedChange,
  header,
  children,
  absolute = true,
  visible = true,
  onExited,
  fill = false,
  toggleDisabled = false,
  style,
}: SnapSheetProps) {
  const [uncontrolledExpanded, setUncontrolledExpanded] = useState(defaultExpanded);
  const expanded = expandedProp ?? uncontrolledExpanded;
  const skipExpandedEffect = useRef(false);
  const armed = useRef(false);
  const glass = useLiquidGlass();
  const { theme } = useUniwind();

  const reduceMotion = useReducedMotion();
  const [headerHeight, setHeaderHeight] = useState(0);
  const [bodyHeight, setBodyHeight] = useState(0);
  const exitDistance = (exitOffset ?? bottomOffset) + EXIT_EXTRA;

  const height = useSharedValue(0);
  const translateY = useSharedValue(1200);
  const dragStart = useSharedValue(0);
  const headerH = useSharedValue(0);
  const bodyH = useSharedValue(0);
  const maxH = useSharedValue(maxHeight);
  const exitD = useSharedValue(exitDistance);
  const expandedSV = useSharedValue(expanded);

  const expandedHeight = snapHeight(true, headerHeight, bodyHeight, maxHeight, fill);

  const setExpanded = useCallback(
    (next: boolean) => {
      if (expandedProp === undefined) setUncontrolledExpanded(next);
      onExpandedChange?.(next);
    },
    [expandedProp, onExpandedChange],
  );

  const toggle = useCallback(() => {
    if (toggleDisabled) return;
    setExpanded(!expanded);
  }, [expanded, setExpanded, toggleDisabled]);

  useEffect(() => {
    maxH.set(maxHeight);
    headerH.set(headerHeight);
    bodyH.set(bodyHeight);
    exitD.set(exitDistance);
    expandedSV.set(expanded);
  }, [maxHeight, headerHeight, bodyHeight, exitDistance, expanded, maxH, headerH, bodyH, exitD, expandedSV]);

  const notifyExited = useCallback(() => {
    onExited?.();
  }, [onExited]);

  const applySnap = useCallback(
    (next: boolean) => {
      const target = snapHeight(next, headerHeight, bodyHeight, maxHeight, fill);
      if (target <= 0) return;
      if (next && !fill && bodyHeight <= 0) return;
      if (!armed.current) {
        height.set(target);
        translateY.set(target + exitDistance);
        armed.current = true;
        if (visible) {
          translateY.set(reduceMotion ? withTiming(0, FADE) : withSpring(0, ENTER_SPRING));
        } else {
          notifyExited();
        }
        return;
      }
      height.set(withSpring(target, SPRING));
    },
    [headerHeight, bodyHeight, maxHeight, fill, height, translateY, visible, notifyExited, reduceMotion, exitDistance],
  );

  useEffect(() => {
    if (!armed.current) return;
    if (visible) {
      translateY.set(reduceMotion ? withTiming(0, FADE) : withSpring(0, ENTER_SPRING));
      return;
    }
    const hideTo = (height.get() > 0 ? height.get() : 420) + exitDistance;
    const onDone = (finished?: boolean) => {
      "worklet";
      if (finished) scheduleOnRN(notifyExited);
    };
    translateY.set(reduceMotion ? withTiming(hideTo, FADE, onDone) : withSpring(hideTo, ENTER_SPRING, onDone));
    // exitDistance no reinicia la salida: solo importa al empezar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, notifyExited, height, translateY, reduceMotion]);

  useEffect(() => {
    if (skipExpandedEffect.current) {
      skipExpandedEffect.current = false;
      return;
    }
    applySnap(expanded);
  }, [applySnap, expanded]);

  const commitExpanded = useCallback(
    (next: boolean) => {
      skipExpandedEffect.current = true;
      setExpanded(next);
    },
    [setExpanded],
  );

  // El mapa se entera de la altura cuando el sheet se asienta, no en cada frame:
  // así no se re-renderiza todo el mapa durante la animación.
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastReported = useRef(-1);
  const reportHeight = useCallback(
    (next: number) => {
      if (settleTimer.current) clearTimeout(settleTimer.current);
      settleTimer.current = setTimeout(() => {
        if (next === lastReported.current) return;
        lastReported.current = next;
        onHeight?.(next);
      }, HEIGHT_SETTLE_MS);
    },
    [onHeight],
  );
  useEffect(
    () => () => {
      if (settleTimer.current) clearTimeout(settleTimer.current);
    },
    [],
  );

  useAnimatedReaction(
    () => Math.round(Math.max(0, height.get() - translateY.get())),
    (current, previous) => {
      if (current !== previous) scheduleOnRN(reportHeight, current);
    },
  );

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!toggleDisabled)
        .activeOffsetY([-10, 10])
        .failOffsetX([-36, 36])
        .onStart(() => {
          dragStart.set(height.get());
        })
        .onUpdate((event) => {
          const minHeight = headerH.get();
          const maxSnap = fill ? maxH.get() : Math.min(maxH.get(), headerH.get() + bodyH.get());
          if (minHeight <= 0 || maxSnap < minHeight) return;
          height.set(rubberBand(dragStart.get() - event.translationY, minHeight, maxSnap));
        })
        .onEnd((event) => {
          const minHeight = headerH.get();
          const maxSnap = fill ? maxH.get() : Math.min(maxH.get(), headerH.get() + bodyH.get());
          if (minHeight <= 0) return;
          // Proyecta dónde terminaría el sheet con su impulso y encaja en lo más cercano.
          const projected = height.get() - ((event.velocityY / 1000) * DECELERATION) / (1 - DECELERATION);
          const nextExpanded = Math.abs(projected - maxSnap) < Math.abs(projected - minHeight);
          const flick = Math.abs(event.velocityY) > FLICK_VELOCITY;
          height.set(
            withSpring(nextExpanded ? maxSnap : minHeight, {
              ...(flick ? FLICK_SPRING : SPRING),
              velocity: -event.velocityY,
            }),
          );
          if (nextExpanded !== expandedSV.get()) scheduleOnRN(hapticSnap);
          scheduleOnRN(commitExpanded, nextExpanded);
        }),
    [commitExpanded, dragStart, height, headerH, bodyH, maxH, fill, expandedSV, toggleDisabled],
  );

  const motionStyle = useAnimatedStyle(() => {
    const offset = translateY.get();
    const travel = Math.max(height.get() + exitD.get(), 1);
    return {
      // Liquid Glass deja de pintarse con opacidad < 1: con vidrio solo se desliza.
      opacity: glass && !reduceMotion ? 1 : Math.max(0, 1 - offset / travel),
      transform: [{ translateY: reduceMotion ? 0 : offset }],
    };
  });

  const heightStyle = useAnimatedStyle(() => {
    if (height.get() <= 0) return {};
    return { height: height.get() };
  });

  const onHeaderLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    if (next > 0 && next !== headerHeight) setHeaderHeight(next);
  };

  const onBodySize = (_width: number, nextHeight: number) => {
    const next = Math.round(nextHeight);
    if (next > 0 && next !== bodyHeight) setBodyHeight(next);
  };

  const onGrabberAction = (event: AccessibilityActionEvent) => {
    if (toggleDisabled) return;
    const action = event.nativeEvent.actionName;
    if (action === "activate") toggle();
    else if (action === "increment" && !expanded) setExpanded(true);
    else if (action === "decrement" && expanded) setExpanded(false);
  };

  const headerNode = typeof header === "function" ? header({ expanded, toggle }) : header;
  const canScroll = expanded && (fill || (expandedHeight >= maxHeight && bodyHeight > 0));
  const shape = { borderRadius: RADIUS, ...CONTINUOUS };

  const content = (
    <>
      <GestureDetector gesture={gesture}>
        <View onLayout={onHeaderLayout} className="px-5 pt-1">
          <Pressable
            accessibilityRole="adjustable"
            accessibilityLabel={expanded ? "Recoger panel" : "Desplegar panel"}
            accessibilityState={{ expanded, disabled: toggleDisabled }}
            accessibilityActions={[
              { name: "activate", label: expanded ? "Recoger" : "Desplegar" },
              { name: "increment", label: "Desplegar" },
              { name: "decrement", label: "Recoger" },
            ]}
            onAccessibilityAction={onGrabberAction}
            onPress={toggle}
            disabled={toggleDisabled}
            hitSlop={{ top: 12, bottom: 8, left: 40, right: 40 }}
            className="mb-1 h-5 items-center justify-center self-center px-6"
          >
            <View className="h-1.25 w-9 rounded-full bg-handle" />
          </Pressable>
          {headerNode}
        </View>
      </GestureDetector>
      <ScrollView
        scrollEnabled={canScroll}
        bounces={false}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets={fill}
        onContentSizeChange={onBodySize}
        style={canScroll ? { flex: 1 } : { flexGrow: 0 }}
        contentContainerClassName="px-5 pb-5 pt-1"
        contentContainerStyle={fill ? { flexGrow: 1 } : undefined}
        pointerEvents={expanded ? "auto" : "none"}
      >
        {children}
      </ScrollView>
    </>
  );

  return (
    <View
      pointerEvents={visible ? "box-none" : "none"}
      style={[
        absolute
          ? {
              position: "absolute",
              left: 0,
              right: 0,
              bottom: bottomOffset,
              zIndex: 30,
            }
          : null,
        { maxHeight },
        style,
      ]}
    >
      <Animated.View style={[{ maxHeight, marginHorizontal: SHEET_SIDE }, motionStyle]}>
        {glass ? (
          <GlassView
            glassEffectStyle="regular"
            colorScheme={theme === "dark" ? "dark" : "light"}
            style={[shape, { overflow: "hidden" }]}
          >
            <Animated.View style={[{ overflow: "hidden" }, heightStyle]}>{content}</Animated.View>
          </GlassView>
        ) : (
          <View className="elev-raised" style={shape}>
            <Animated.View
              className="border border-chrome-border bg-chrome"
              style={[shape, { overflow: "hidden" }, heightStyle]}
            >
              {content}
            </Animated.View>
          </View>
        )}
      </Animated.View>
    </View>
  );
}
