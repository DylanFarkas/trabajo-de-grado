import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

import { Icon } from "@/components/Icon";
import { SnapSheet } from "@/components/SnapSheet";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/parts";
import { PressableScale } from "@/components/ui/PressableScale";
import { SheetHeader } from "@/components/ui/SheetHeader";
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
  const submitDisabled = loading || prompt.trim().length === 0;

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
        maxHeight={maxHeight}
        onHeight={onHeight}
        visible={visible}
        onExited={onExited}
        header={({ expanded, toggle }) => (
          <SheetHeader
            title="Asistente de rutas"
            subtitle="Di a dónde quieres ir en el campus"
            expanded={expanded}
            onToggle={toggle}
            toggleLabel="asistente"
            toggleDisabled={loading}
            onClose={onClose}
            closeLabel="Cerrar asistente"
          />
        )}
      >
        <View className="mb-3 rounded-[22px] border border-hairline bg-surface p-3.5 shadow-[0_2px_10px_rgba(17,17,17,0.05)]">
          <TextInput
            value={prompt}
            onChangeText={onPromptChange}
            placeholder="Ej: quiero ir al B13"
            placeholderTextColorClassName="accent-faint"
            selectionColorClassName="accent-brand"
            cursorColorClassName="accent-brand"
            className="min-h-20 px-0 pb-2 font-sans text-[17px] leading-6 text-ink"
            style={{
              margin: 0,
              includeFontPadding: false,
              paddingTop: Platform.OS === "android" ? 4 : 2,
            }}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            autoCorrect
            autoCapitalize="sentences"
            editable={!loading}
            underlineColorAndroid="transparent"
            importantForAutofill="no"
            accessibilityLabel="Pedido en lenguaje natural"
          />
          <View className="flex-row items-center">
            <Icon name="auto-awesome" size={15} colorClassName="accent-faint" />
            <Text className={`${T.caption} ml-1.5 min-w-0 flex-1 text-muted`} numberOfLines={1}>
              Solo rutas dentro del campus
            </Text>
            <Button
              label="Generar ruta"
              icon="arrow-upward"
              size="sm"
              accessibilityLabel="Generar ruta con el asistente"
              disabled={submitDisabled && !loading}
              loading={loading}
              onPress={onSubmit}
            />
          </View>
        </View>

        {error ? <Notice tone="danger" text={error} className="mb-3" /> : null}

        {onToggleMockLocation ? (
          <PressableScale
            accessibilityRole="switch"
            accessibilityState={{ checked: mockLocationActive }}
            accessibilityLabel="Ubicación de prueba en el campus"
            disabled={loading}
            onPress={onToggleMockLocation}
            haptic="select"
            scaleTo={0.98}
            className="mb-4 flex-row items-center rounded-[20px] bg-grouped p-3.5"
          >
            <View className="mr-3 size-9 items-center justify-center rounded-xl bg-surface">
              <Icon name="place" size={20} colorClassName={mockLocationActive ? "accent-route" : "accent-ink-2"} />
            </View>
            <View className="min-w-0 flex-1 pr-2.5">
              <Text className="text-[15px] font-bold text-ink">Ubicación de prueba</Text>
              <Text className={`${T.caption} mt-0.5 text-muted`}>
                {mockLocationActive
                  ? "Activa · cerca de la Biblioteca (E19)"
                  : "Actívala si estás fuera del campus"}
              </Text>
            </View>
            <View
              className={`h-7.5 w-12.5 flex-row items-center rounded-full px-0.5 ${
                mockLocationActive ? "justify-end bg-[#34c759]" : "justify-start bg-fill-strong"
              }`}
            >
              <View className="size-6.5 rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.18)]" />
            </View>
          </PressableScale>
        ) : null}

        <Text className={`${T.eyebrow} mb-2.5 text-muted`}>Prueba con</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          className="-mx-5 mb-1"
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
              className="mr-2 h-9 justify-center rounded-full border border-hairline bg-surface px-3.5"
            >
              <Text className="text-[13px] font-semibold text-ink-2">{example}</Text>
            </PressableScale>
          ))}
        </ScrollView>
      </SnapSheet>
    </KeyboardAvoidingView>
  );
}
