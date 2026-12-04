import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

/**
 * Háptica con causa: solo cuando algo cambia de verdad (selección, encaje de un
 * sheet, éxito o error). En Android se usan los efectos del sistema
 * (`performHapticFeedback`), que son nítidos y respetan los ajustes del
 * teléfono; el vibrador genérico de `impactAsync` se siente tosco allí.
 */
const android = Platform.OS === "android";

function run(effect: () => Promise<void>) {
  if (Platform.OS === "web") return;
  effect().catch(() => {});
}

/** Toque ligero: botón principal, acción puntual. */
export function hapticTap() {
  run(() =>
    android
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Virtual_Key)
      : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  );
}

/** Cambio de selección: pestañas, segmentos, opciones, lugar en el mapa. */
export function hapticSelect() {
  run(() =>
    android
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Tick)
      : Haptics.selectionAsync(),
  );
}

/** Un sheet encaja en otra altura tras arrastrarlo. */
export function hapticSnap() {
  run(() =>
    android
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Frequent_Tick)
      : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft),
  );
}

/** Pulsación larga que dispara una acción (soltar un punto en el mapa). */
export function hapticLongPress() {
  run(() =>
    android
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Long_Press)
      : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  );
}

export function hapticSuccess() {
  run(() =>
    android
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm)
      : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  );
}

export function hapticWarning() {
  run(() =>
    android
      ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Reject)
      : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
  );
}
