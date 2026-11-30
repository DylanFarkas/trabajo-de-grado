import { useEffect } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from "react-native";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { Icon } from "@/components/Icon";
import { SnapSheet } from "@/components/SnapSheet";
import { Notice } from "@/components/ui/parts";
import { PressableScale } from "@/components/ui/PressableScale";
import { SheetHeader } from "@/components/ui/SheetHeader";
import { CONTINUOUS } from "@/components/ui/Surface";
import { Switch } from "@/components/ui/Switch";
import { T } from "@/components/ui/type";

const EXAMPLES = [
  "Quiero ir al B13",
  "Desde E19 al B13",
  "Llévame al parqueadero P9",
  "En bici al B13",
  "El parqueadero más cercano",
] as const;

type AssistantSheetProps = {
  bottomOffset: number;
  maxHeight: number;
  prompt: string;
  onPromptChange: (value: string) => void;
  onSubmit: () => void;
  onClose: () => void;
  loading?: boolean;
  error?: string | null;
  mockLocationActive?: boolean;
  onToggleMockLocation?: () => void;
  onHeight?: (height: number) => void;
  visible?: boolean;
  onExited?: () => void;
};

/** "Pensando…" con un pulso suave mientras el asistente interpreta el pedido. */
function Thinking() {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) return;
    pulse.set(withRepeat(withTiming(0.35, { duration: 700 }), -1, true));
  }, [pulse, reduceMotion]);
  const style = useAnimatedStyle(() => ({ opacity: pulse.get() }));

  return (
    <Animated.View
      entering={FadeIn.duration(160)}
      className="mb-3 flex-row items-center px-1"
      accessibilityLiveRegion="polite"
      accessibilityLabel="Interpretando tu pedido"
    >
      <Animated.View style={style}>
        <Icon name="auto-awesome" size={16} colorClassName="accent-ink-2" />
      </Animated.View>
      <Text className={`${T.subStrong} ml-2 text-ink-2`}>Pensando en tu ruta…</Text>
    </Animated.View>
  );
}

export function AssistantSheet({
  bottomOffset,
  maxHeight,
  prompt,
  onPromptChange,
  onSubmit,
  onClose,
  loading = false,
  error = null,
  mockLocationActive = false,
  onToggleMockLocation,
  onHeight,
  visible,
  onExited,
}: AssistantSheetProps) {
  const canSend = !loading && prompt.trim().length > 0;
  const needsOrigin = Boolean(error && /Ubicación de prueba/i.test(error) && !mockLocationActive);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="absolute left-0 right-0 z-30"
      style={{ bottom: bottomOffset }}
      pointerEvents={visible === false ? "none" : "box-none"}
    >
      <SnapSheet
        absolute={false}
        bottomOffset={0}
        exitOffset={bottomOffset}
        maxHeight={maxHeight}
        onHeight={onHeight}
        visible={visible}
        onExited={onExited}
        toggleDisabled={loading}
        header={({ expanded, toggle }) => (
          <SheetHeader
            title="Asistente de rutas"
            subtitle="Dime a dónde quieres ir dentro del campus"
            expanded={expanded}
            onToggle={toggle}
            toggleDisabled={loading}
            onClose={onClose}
            closeLabel="Cerrar asistente"
          />
        )}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          className="-mx-5 mb-3"
          contentContainerClassName="px-5"
        >
          {EXAMPLES.map((example) => (
            <PressableScale
              key={example}
              accessibilityRole="button"
              accessibilityLabel={`Usar ejemplo: ${example}`}
              disabled={loading}
              onPress={() => onPromptChange(example)}
              haptic="select"
              className="mr-2 h-9 justify-center rounded-full bg-fill px-3.5"
            >
              <Text className={`${T.subStrong} text-ink-2`}>{example}</Text>
            </PressableScale>
          ))}
        </ScrollView>

        {loading ? <Thinking /> : null}

        <View className="mb-2 flex-row items-end bg-grouped py-2 pl-4 pr-2" style={{ borderRadius: 24, ...CONTINUOUS }}>
          <TextInput
            value={prompt}
            onChangeText={onPromptChange}
            placeholder="Ej.: quiero ir al B13"
            placeholderTextColorClassName="accent-muted"
            selectionColorClassName="accent-brand"
            cursorColorClassName="accent-brand"
            className="max-h-28 min-h-10 min-w-0 flex-1 py-2 font-sans text-[16px] leading-[22px] text-ink"
            style={{ margin: 0, includeFontPadding: false }}
            multiline
            textAlignVertical="top"
            autoCorrect
            autoCapitalize="sentences"
            editable={!loading}
            underlineColorAndroid="transparent"
            importantForAutofill="no"
            submitBehavior="blurAndSubmit"
            returnKeyType="send"
            onSubmitEditing={() => {
              if (canSend) onSubmit();
            }}
            accessibilityLabel="Pedido en lenguaje natural"
          />
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Generar ruta con el asistente"
            accessibilityState={{ disabled: !canSend, busy: loading }}
            disabled={!canSend}
            haptic="tap"
            scaleTo={0.9}
            onPress={onSubmit}
            className={`mb-0.5 ml-2 size-9 items-center justify-center rounded-full ${canSend || loading ? "bg-ink" : "bg-fill-strong"}`}
          >
            {loading ? (
              <ActivityIndicator size="small" colorClassName="accent-on-ink" />
            ) : (
              <Icon name="arrow-upward" size={18} colorClassName={canSend ? "accent-on-ink" : "accent-muted"} weight="bold" />
            )}
          </PressableScale>
        </View>
        <Text className={`${T.caption} mb-3 px-1 text-muted`}>
          Solo arma rutas dentro del campus. Puedes decir desde dónde sales y cómo vas.
        </Text>

        {error ? (
          <Notice
            tone="danger"
            text={error}
            actionLabel={needsOrigin && onToggleMockLocation ? "Activar ubicación de prueba" : undefined}
            onAction={needsOrigin ? onToggleMockLocation : undefined}
            className="mb-3"
          />
        ) : null}

        {onToggleMockLocation ? (
          <View className="mb-1 flex-row items-center bg-grouped px-4 py-3" style={{ borderRadius: 20, ...CONTINUOUS }}>
            <Icon name="place" size={20} colorClassName={mockLocationActive ? "accent-route" : "accent-ink-2"} />
            <View className="ml-3 min-w-0 flex-1 pr-3">
              <Text className={`${T.calloutStrong} text-ink`}>Ubicación de prueba</Text>
              <Text className={`${T.caption} mt-0.5 text-muted`}>
                {mockLocationActive ? "Activa · cerca de la Biblioteca (E19)" : "Úsala si estás fuera del campus"}
              </Text>
            </View>
            <Switch
              value={mockLocationActive}
              onValueChange={() => onToggleMockLocation()}
              disabled={loading}
              accessibilityLabel="Ubicación de prueba en el campus"
            />
          </View>
        ) : null}
      </SnapSheet>
    </KeyboardAvoidingView>
  );
}
