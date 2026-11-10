import type { ComponentProps, ReactNode } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import type MaterialIcons from "@expo/vector-icons/MaterialIcons";

import { Icon } from "@/components/Icon";
import { PressableScale, type PressHaptic } from "@/components/ui/PressableScale";

export type IconName = ComponentProps<typeof MaterialIcons>["name"];

type ButtonVariant = "primary" | "secondary" | "plain" | "brand" | "outline";
type ButtonSize = "lg" | "md" | "sm";

const VARIANT: Record<ButtonVariant, { box: string; text: string; icon: string }> = {
  primary: { box: "bg-ink", text: "text-on-ink", icon: "accent-on-ink" },
  secondary: { box: "bg-fill", text: "text-ink", icon: "accent-ink" },
  plain: { box: "", text: "text-ink-2", icon: "accent-ink-2" },
  brand: { box: "bg-brand", text: "text-on-brand", icon: "accent-on-brand" },
  outline: { box: "border border-hairline bg-surface", text: "text-ink", icon: "accent-ink" },
};

const SIZE: Record<ButtonSize, { box: string; text: string; icon: number }> = {
  lg: { box: "h-[52px] rounded-2xl px-5", text: "text-[16px] font-bold", icon: 19 },
  md: { box: "h-11 rounded-[14px] px-4", text: "text-[15px] font-bold", icon: 18 },
  sm: { box: "h-9 rounded-full px-3.5", text: "text-[13px] font-bold", icon: 16 },
};

export function Button({
  label,
  icon,
  trailingIcon,
  onPress,
  variant = "primary",
  size = "lg",
  loading = false,
  disabled = false,
  accessibilityLabel,
  haptic,
  className = "",
  children,
}: {
  label: string;
  icon?: IconName;
  trailingIcon?: IconName;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  haptic?: PressHaptic;
  className?: string;
  children?: ReactNode;
}) {
  const v = VARIANT[variant];
  const s = SIZE[size];
  const inactive = disabled || loading;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      haptic={haptic ?? (variant === "primary" || variant === "brand" ? "tap" : null)}
      className={`flex-row items-center justify-center ${s.box} ${v.box} ${disabled ? "opacity-35" : ""} ${className}`}
    >
      {loading ? (
        <ActivityIndicator size="small" colorClassName={v.icon} />
      ) : icon ? (
        <Icon name={icon} size={s.icon} colorClassName={v.icon} />
      ) : null}
      <Text className={`${s.text} ${v.text} ${loading || icon ? "ml-2" : ""}`} numberOfLines={1}>
        {label}
      </Text>
      {trailingIcon && !loading ? (
        <View className="ml-1.5">
          <Icon name={trailingIcon} size={s.icon} colorClassName={v.icon} />
        </View>
      ) : null}
      {children}
    </PressableScale>
  );
}

type IconButtonVariant = "fill" | "elevated" | "plain" | "ink";

const ICON_VARIANT: Record<IconButtonVariant, { box: string; icon: string }> = {
  fill: { box: "bg-fill", icon: "accent-ink-2" },
  elevated: { box: "bg-elevated shadow-[0_4px_14px_rgba(17,17,17,0.12)]", icon: "accent-ink" },
  plain: { box: "", icon: "accent-muted" },
  ink: { box: "bg-ink", icon: "accent-on-ink" },
};

const ICON_SIZE = {
  sm: { box: "size-8", icon: 18, slop: 6 },
  md: { box: "size-9", icon: 20, slop: 4 },
  lg: { box: "size-11", icon: 22, slop: 0 },
} as const;

/** Botón circular de icono. El área de toque llega a 44 pt con hitSlop. */
export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  variant = "fill",
  size = "md",
  disabled = false,
  haptic = null,
  className = "",
}: {
  icon: IconName;
  onPress?: () => void;
  accessibilityLabel: string;
  variant?: IconButtonVariant;
  size?: keyof typeof ICON_SIZE;
  disabled?: boolean;
  haptic?: PressHaptic;
  className?: string;
}) {
  const v = ICON_VARIANT[variant];
  const s = ICON_SIZE[size];
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      haptic={haptic}
      scaleTo={0.92}
      hitSlop={s.slop}
      className={`items-center justify-center rounded-full ${s.box} ${v.box} ${disabled ? "opacity-35" : ""} ${className}`}
    >
      <Icon name={icon} size={s.icon} colorClassName={v.icon} />
    </PressableScale>
  );
}
