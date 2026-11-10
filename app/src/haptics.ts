import * as Haptics from "expo-haptics";
import { AccessibilityInfo, Platform } from "react-native";

let reduceMotion = false;

if (Platform.OS !== "web") {
  void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
    reduceMotion = enabled;
  });
  AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => {
    reduceMotion = enabled;
  });
}

function run(effect: () => Promise<void>) {
  if (Platform.OS === "web" || reduceMotion) return;
  effect().catch(() => {});
}

/** Toque ligero: botón principal, chip, acción puntual. */
export function hapticTap() {
  run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

/** Cambio de selección: pestañas, segmentos, opciones. */
export function hapticSelect() {
  run(() => Haptics.selectionAsync());
}

export function hapticSuccess() {
  run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}

export function hapticWarning() {
  run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
}
