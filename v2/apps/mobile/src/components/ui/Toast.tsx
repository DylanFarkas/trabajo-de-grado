import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Pressable, Text, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";

import { Icon, type IconName } from "@/components/Icon";
import { ChromeSurface } from "@/components/ui/Surface";
import { T } from "@/components/ui/type";

export type ToastKind = "loading" | "info" | "success" | "error";

export type ToastMessage = {
  id: number;
  kind: ToastKind;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
};

type ShowOptions = {
  actionLabel?: string;
  onAction?: () => void;
  /** ms antes de ocultarse. `loading` no se oculta solo. */
  duration?: number;
};

const DURATION: Record<ToastKind, number> = {
  loading: 0,
  info: 2600,
  success: 2400,
  error: 4200,
};

const ICON: Record<Exclude<ToastKind, "loading">, { name: IconName; color: string }> = {
  info: { name: "info-outline", color: "accent-ink-2" },
  success: { name: "check-circle", color: "accent-success" },
  error: { name: "error-outline", color: "accent-brand-ink" },
};

let nextId = 1;

/**
 * Aviso breve sobre el mapa: una sola píldora a la vez. Lo nuevo reemplaza a
 * lo anterior; `loading` queda hasta que otra llamada lo cambie o se oculte.
 */
export function useToast() {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const hide = useCallback((id?: number) => {
    setToast((current) => (current && (id == null || current.id === id) ? null : current));
  }, []);

  const show = useCallback(
    (text: string, kind: ToastKind = "info", options: ShowOptions = {}) => {
      const id = nextId++;
      clearTimer();
      setToast({ id, kind, text, actionLabel: options.actionLabel, onAction: options.onAction });
      const duration = options.duration ?? DURATION[kind];
      if (duration > 0) timer.current = setTimeout(() => hide(id), duration);
      if (kind !== "loading") AccessibilityInfo.announceForAccessibility(text);
      return id;
    },
    [hide],
  );

  useEffect(() => clearTimer, []);

  return { toast, show, hide };
}

export function ToastView({ toast, top }: { toast: ToastMessage | null; top: number }) {
  return (
    <View
      pointerEvents="box-none"
      style={{ position: "absolute", top, left: 16, right: 16, zIndex: 45, alignItems: "center" }}
    >
      {toast ? (
        <Animated.View
          key={toast.id}
          entering={FadeInUp.springify().damping(22).stiffness(260)}
          exiting={FadeOutUp.duration(160)}
          accessibilityLiveRegion="polite"
          accessibilityRole={toast.kind === "error" ? "alert" : undefined}
          style={{ maxWidth: "100%" }}
        >
          <ChromeSurface
            radius={22}
            elevation="float"
            contentClassName="min-h-11 flex-row items-center py-2.5 pl-3.5 pr-4"
          >
            {toast.kind === "loading" ? (
              <ActivityIndicator size="small" colorClassName="accent-ink-2" />
            ) : (
              <Icon name={ICON[toast.kind].name} size={18} colorClassName={ICON[toast.kind].color} />
            )}
            <Text className={`${T.subStrong} ml-2 shrink text-ink`} numberOfLines={2} maxFontSizeMultiplier={1.3}>
              {toast.text}
            </Text>
            {toast.actionLabel && toast.onAction ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={toast.actionLabel}
                onPress={toast.onAction}
                hitSlop={10}
                className="ml-3 active:opacity-60"
              >
                <Text className="text-[13px] font-bold text-ink underline" maxFontSizeMultiplier={1.3}>
                  {toast.actionLabel}
                </Text>
              </Pressable>
            ) : null}
          </ChromeSurface>
        </Animated.View>
      ) : null}
    </View>
  );
}
