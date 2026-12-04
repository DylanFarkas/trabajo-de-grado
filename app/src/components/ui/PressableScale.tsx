import { type ReactNode } from "react";
import { type GestureResponderEvent, type PressableProps, Pressable } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";

import { hapticSelect, hapticTap } from "@/haptics";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type PressHaptic = "tap" | "select" | null;

export type PressableScaleProps = Omit<PressableProps, "children"> & {
  className?: string;
  children?: ReactNode;
  /** Escala mientras el dedo está abajo. 1 la desactiva. */
  scaleTo?: number;
  haptic?: PressHaptic;
};

/**
 * Pressable con respuesta en el toque: se comprime al bajar el dedo y vuelve
 * con un resorte sin rebote al soltar. Nunca bloquea la entrada.
 */
export function PressableScale({
  scaleTo = 0.97,
  haptic = null,
  onPressIn,
  onPressOut,
  onPress,
  style,
  children,
  ...rest
}: PressableScaleProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  const handlePressIn = (event: GestureResponderEvent) => {
    if (scaleTo !== 1) scale.set(withTiming(scaleTo, { duration: 90 }));
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    scale.set(withSpring(1, { damping: 22, stiffness: 340, overshootClamping: true }));
    onPressOut?.(event);
  };

  const handlePress = (event: GestureResponderEvent) => {
    if (haptic === "tap") hapticTap();
    else if (haptic === "select") hapticSelect();
    onPress?.(event);
  };

  return (
    <AnimatedPressable
      {...rest}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={onPress ? handlePress : undefined}
      style={[style as object, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}
