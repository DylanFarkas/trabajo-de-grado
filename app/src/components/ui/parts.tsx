import { useEffect, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, ZoomIn } from "react-native-reanimated";

import { Icon } from "@/components/Icon";
import { IconButton, type IconName } from "@/components/ui/Button";
import { PressableScale } from "@/components/ui/PressableScale";
import { CONTINUOUS } from "@/components/ui/Surface";
import { NUMERIC, T } from "@/components/ui/type";

export function CountPill({ count }: { count: number }) {
  return (
    <View className="ml-2 h-5.5 min-w-5.5 items-center justify-center rounded-full bg-fill px-1.5">
      <Text className="text-[12px] font-semibold text-ink-2" style={NUMERIC}>
        {count}
      </Text>
    </View>
  );
}

export function SectionHeader({
  title,
  count,
  action,
  className = "mb-3 mt-8",
}: {
  title: string;
  count?: number;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <View className={`flex-row items-center ${className}`}>
      <Text className={`${T.headline} text-ink`} accessibilityRole="header">
        {title}
      </Text>
      {count ? <CountPill count={count} /> : null}
      <View className="flex-1" />
      {action}
    </View>
  );
}

type Tone = "neutral" | "brand" | "success" | "warning" | "danger";

const CHIP_TONE: Record<Tone, { box: string; text: string; icon: string }> = {
  neutral: { box: "bg-fill", text: "text-ink-2", icon: "accent-ink-2" },
  brand: { box: "bg-brand-wash", text: "text-brand-ink", icon: "accent-brand" },
  success: { box: "bg-success-wash", text: "text-success", icon: "accent-success" },
  warning: { box: "bg-warning-wash", text: "text-warning", icon: "accent-warning" },
  danger: { box: "bg-brand-wash", text: "text-brand-ink", icon: "accent-brand-ink" },
};

export function Chip({
  label,
  icon,
  tone = "neutral",
  className = "",
}: {
  label: string;
  icon?: IconName;
  tone?: Tone;
  className?: string;
}) {
  const t = CHIP_TONE[tone];
  return (
    <View className={`h-7 max-w-full flex-row items-center rounded-full px-2.5 ${t.box} ${className}`}>
      {icon ? <Icon name={icon} size={14} colorClassName={t.icon} weight="semibold" /> : null}
      <Text
        className={`shrink text-[12px] font-semibold ${t.text} ${icon ? "ml-1" : ""}`}
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
      >
        {label}
      </Text>
    </View>
  );
}

const NOTICE_TONE: Record<Exclude<Tone, "brand">, { box: string; text: string; icon: string }> = {
  neutral: { box: "bg-grouped", text: "text-ink-2", icon: "accent-muted" },
  success: { box: "bg-success-wash", text: "text-success", icon: "accent-success" },
  warning: { box: "bg-warning-wash", text: "text-warning", icon: "accent-warning" },
  danger: { box: "bg-brand-wash", text: "text-brand-ink", icon: "accent-brand-ink" },
};

/** Aviso en línea: estado, advertencia o error, con una acción opcional. */
export function Notice({
  text,
  title,
  tone = "neutral",
  icon,
  actionLabel,
  onAction,
  className = "",
}: {
  text: string;
  title?: string;
  tone?: Exclude<Tone, "brand">;
  icon?: IconName;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}) {
  const t = NOTICE_TONE[tone];
  return (
    <View className={`flex-row items-start px-3.5 py-3 ${t.box} ${className}`} style={{ borderRadius: 16, ...CONTINUOUS }}>
      <View className="mt-px">
        <Icon
          name={icon ?? (tone === "danger" ? "error-outline" : tone === "success" ? "check-circle-outline" : "info-outline")}
          size={18}
          colorClassName={t.icon}
        />
      </View>
      <View className="ml-2.5 min-w-0 flex-1">
        {title ? <Text className={`${T.subStrong} ${t.text}`}>{title}</Text> : null}
        <Text className={`${T.sub} ${t.text}`}>{text}</Text>
        {actionLabel && onAction ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            onPress={onAction}
            hitSlop={8}
            className="mt-1.5 self-start active:opacity-60"
          >
            <Text className={`text-[13px] font-bold underline ${t.text}`}>{actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export type SegmentOption<Id extends string> = {
  id: Id;
  label: string;
  icon?: IconName;
  accessibilityLabel?: string;
};

const THUMB_SPRING = { damping: 26, stiffness: 340, mass: 0.8 } as const;

/**
 * Control segmentado con un indicador que se desliza entre opciones.
 * `stacked` pone el icono sobre la etiqueta para que quepan cuatro opciones.
 */
export function SegmentedControl<Id extends string>({
  options,
  value,
  onChange,
  disabled = false,
  stacked = false,
  role = "tab",
  className = "",
}: {
  options: SegmentOption<Id>[];
  value: Id;
  onChange?: (id: Id) => void;
  disabled?: boolean;
  stacked?: boolean;
  role?: "tab" | "radio";
  className?: string;
}) {
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    options.findIndex((option) => option.id === value),
  );
  const segment = width > 0 ? (width - 8) / options.length : 0;
  const offset = useSharedValue(0);
  const ready = useSharedValue(0);

  useEffect(() => {
    if (segment <= 0) return;
    const target = index * segment;
    if (ready.get() === 0) {
      offset.set(target);
      ready.set(1);
    } else {
      offset.set(withSpring(target, THUMB_SPRING));
    }
  }, [index, segment, offset, ready]);

  const thumbStyle = useAnimatedStyle(() => ({
    opacity: ready.get(),
    transform: [{ translateX: offset.get() }],
  }));

  return (
    <View
      className={`flex-row bg-fill p-1 ${disabled ? "opacity-50" : ""} ${className}`}
      style={{ borderRadius: 14, ...CONTINUOUS }}
      accessibilityRole={role === "tab" ? "tablist" : "radiogroup"}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {segment > 0 ? (
        <Animated.View
          pointerEvents="none"
          className="absolute bottom-1 left-1 top-1 bg-thumb shadow-[0_1px_4px_rgba(17,17,17,0.12)]"
          style={[{ width: segment, borderRadius: 10, ...CONTINUOUS }, thumbStyle]}
        />
      ) : null}
      {options.map((option) => {
        const on = option.id === value;
        return (
          <PressableScale
            key={option.id}
            accessibilityRole={role}
            accessibilityState={{ selected: on, disabled }}
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            disabled={disabled}
            haptic={on ? null : "select"}
            scaleTo={0.96}
            onPress={() => {
              if (!on) onChange?.(option.id);
            }}
            className={`flex-1 items-center justify-center ${stacked ? "h-13" : "h-9 flex-row"}`}
          >
            {option.icon ? (
              <Icon
                name={option.icon}
                size={stacked ? 20 : 17}
                filled={on}
                colorClassName={on ? "accent-ink" : "accent-muted"}
              />
            ) : null}
            <Text
              className={`${stacked ? "mt-0.5 text-[12px]" : `text-[14px] ${option.icon ? "ml-1.5" : ""}`} font-semibold ${
                on ? "text-ink" : "text-muted"
              }`}
              numberOfLines={1}
              maxFontSizeMultiplier={1.3}
            >
              {option.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

/** Lista vertical de paradas unidas por una línea. La última va en rojo de destino. */
export function StopTimeline({ stops }: { stops: { key: string; badge: string; name: string }[] }) {
  return (
    <View>
      {stops.map((stop, index) => {
        const last = index === stops.length - 1;
        return (
          <View key={stop.key} className="flex-row">
            <View className="mr-3 items-center">
              <View className={`size-7 items-center justify-center rounded-full ${last ? "bg-brand" : "bg-fill"}`}>
                <Text className={`text-[12px] font-bold ${last ? "text-on-brand" : "text-ink"}`} style={NUMERIC}>
                  {stop.badge}
                </Text>
              </View>
              {!last ? <View className="my-1 w-0.5 flex-1 rounded-full bg-hairline" /> : null}
            </View>
            <Text className={`${T.bodyStrong} min-w-0 flex-1 pb-4 pt-0.5 text-ink`} numberOfLines={2}>
              {stop.name}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  iconClassName = "accent-ink-2",
  className = "",
}: {
  icon: IconName;
  title: string;
  text: string;
  iconClassName?: string;
  className?: string;
}) {
  return (
    <View className={`items-center bg-grouped px-6 py-7 ${className}`} style={{ borderRadius: 24, ...CONTINUOUS }}>
      <View className="size-12 items-center justify-center rounded-full bg-surface">
        <Icon name={icon} size={24} colorClassName={iconClassName} />
      </View>
      <Text className={`${T.bodyStrong} mt-3 text-center text-ink`}>{title}</Text>
      <Text className={`${T.sub} mt-1 text-center text-muted`}>{text}</Text>
    </View>
  );
}

/** Barra superior de los modales: cerrar a la izquierda, título y una acción a la derecha. */
export function ModalHeader({
  title,
  onClose,
  action,
}: {
  title: string;
  onClose: () => void;
  action?: ReactNode;
}) {
  return (
    <View className="flex-row items-center justify-between px-4 pb-3 pt-4">
      <View className="w-20 items-start">
        <IconButton icon="close" accessibilityLabel="Cerrar" onPress={onClose} />
      </View>
      <Text className={`${T.headline} min-w-0 flex-1 text-center text-ink`} numberOfLines={1} accessibilityRole="header">
        {title}
      </Text>
      <View className="w-20 items-end">{action}</View>
    </View>
  );
}

/** Pantalla de confirmación tras enviar algo: el check entra con un solo pulso. */
export function SuccessState({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <View className="flex-1 items-center justify-center px-8 pb-16">
      <Animated.View
        entering={ZoomIn.springify().damping(14).stiffness(180)}
        className="size-24 items-center justify-center rounded-full bg-success-wash"
      >
        <View className="size-16 items-center justify-center rounded-full bg-success">
          <Icon name="check" size={34} colorClassName="accent-on-ink" weight="bold" />
        </View>
      </Animated.View>
      <Text className={`${T.largeTitle} mt-6 text-center text-ink`}>{title}</Text>
      <Text className={`${T.body} mt-2 text-center text-muted`}>{text}</Text>
      <View className="mt-8 w-full">{children}</View>
    </View>
  );
}

/** Tarjeta de filtro con número grande (Mis aportes, Mis reportes). */
export function StatTile({
  count,
  label,
  active,
  onPress,
  className = "",
}: {
  count: number;
  label: string;
  active: boolean;
  onPress: () => void;
  className?: string;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${label}: ${count}`}
      haptic="select"
      onPress={onPress}
      className={`flex-1 px-3 py-3 ${active ? "bg-ink" : "bg-grouped"} ${className}`}
      style={{ borderRadius: 16, ...CONTINUOUS }}
    >
      <Text className={`${T.title} ${active ? "text-on-ink" : "text-ink"}`} style={NUMERIC}>
        {count}
      </Text>
      <Text className={`mt-0.5 text-[12px] font-semibold ${active ? "text-on-ink" : "text-muted"}`} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

/**
 * Acción grande de una ficha (Cómo llegar, Aportar, Compartir). La principal va
 * en tinta; el resto en gris. Todas del mismo ancho, en fila.
 */
export function ActionTile({
  icon,
  label,
  accessibilityLabel,
  accessibilityHint,
  onPress,
  primary = false,
  className = "",
}: {
  icon: IconName;
  label: string;
  accessibilityLabel: string;
  accessibilityHint?: string;
  onPress: () => void;
  primary?: boolean;
  className?: string;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      haptic="tap"
      onPress={onPress}
      className={`h-[60px] min-w-0 flex-1 items-center justify-center px-2 ${primary ? "bg-ink" : "bg-fill"} ${className}`}
      style={{ borderRadius: 16, ...CONTINUOUS }}
    >
      <Icon name={icon} size={20} colorClassName={primary ? "accent-on-ink" : "accent-ink"} weight="semibold" />
      <Text
        className={`${T.captionStrong} mt-1 ${primary ? "text-on-ink" : "text-ink"}`}
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
      >
        {label}
      </Text>
    </PressableScale>
  );
}
