import { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { hapticSelect } from "@/haptics";

const TRACK_W = 50;
const TRACK_H = 30;
const THUMB = 26;
const TRAVEL = TRACK_W - THUMB - 4;
const SPRING = { damping: 20, stiffness: 320, mass: 0.7 } as const;

/**
 * Interruptor con el pulgar que se desliza con un resorte. El color "encendido"
 * aparece con un fundido sobre el riel gris.
 */
export function Switch({
  value,
  onValueChange,
  disabled = false,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel: string;
}) {
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    progress.set(withSpring(value ? 1 : 0, SPRING));
  }, [value, progress]);

  const onStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: progress.get() * TRAVEL }] }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={() => {
        hapticSelect();
        onValueChange(!value);
      }}
      className={disabled ? "opacity-40" : ""}
    >
      <View className="justify-center rounded-full bg-fill-strong" style={{ width: TRACK_W, height: TRACK_H }}>
        <Animated.View
          className="absolute inset-0 rounded-full bg-switch-on"
          style={onStyle}
        />
        <Animated.View
          className="rounded-full bg-white shadow-[0_2px_5px_rgba(0,0,0,0.18)]"
          style={[{ width: THUMB, height: THUMB, marginLeft: 2 }, thumbStyle]}
        />
      </View>
    </Pressable>
  );
}
