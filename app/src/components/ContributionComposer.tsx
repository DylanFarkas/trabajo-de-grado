import { type ComponentRef, useRef, useState } from "react";
import { Keyboard, Modal, Platform, ScrollView, Text, TextInput, View } from "react-native";
import { ScopedTheme } from "uniwind";

import { Icon } from "@/components/Icon";
import { Button, type IconName } from "@/components/ui/Button";
import { ModalHeader, Notice, SuccessState } from "@/components/ui/parts";
import { PressableScale } from "@/components/ui/PressableScale";
import { T } from "@/components/ui/type";
import { BODY_MAX, BODY_MIN } from "@/contributions";
import { hapticSuccess } from "@/haptics";

const SUGGESTIONS: { label: string; icon: IconName }[] = [
  { label: "Horarios", icon: "schedule" },
  { label: "Servicios", icon: "room-service" },
  { label: "Accesibilidad", icon: "accessible" },
  { label: "Cómo entrar", icon: "door-front" },
  { label: "Consejo", icon: "lightbulb-outline" },
];

type ComposerProps = {
  visible: boolean;
  placeName: string;
  initialBody?: string;
  onSubmit: (body: string) => Promise<void>;
  onClose: () => void;
  onSeeMine?: () => void;
};

export function ContributionComposer({
  visible,
  placeName,
  initialBody = "",
  onSubmit,
  onClose,
  onSeeMine,
}: ComposerProps) {
  const editing = initialBody.length > 0;
  const [body, setBody] = useState(initialBody);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const trimmed = body.trim();
  const canSend = !busy && trimmed.length >= BODY_MIN && trimmed !== initialBody.trim();
  const nearLimit = body.length > BODY_MAX * 0.9;

  const send = async () => {
    if (!canSend) return;
    Keyboard.dismiss();
    setBusy(true);
    setError(null);
    try {
      await onSubmit(trimmed);
      hapticSuccess();
      if (editing) {
        onClose();
      } else {
        setSent(true);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo enviar.");
    } finally {
      setBusy(false);
    }
  };

  const addSuggestion = (label: string) => {
    setBody((current) => {
      const prefix = `${label}: `;
      if (!current.trim()) return prefix;
      return `${current.replace(/\s+$/, "")}\n${prefix}`;
    });
    inputRef.current?.focus();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === "ios" ? "pageSheet" : "fullScreen"}
      onRequestClose={onClose}
    >
      <ScopedTheme theme="light">
        <View className="flex-1 bg-surface">
          <ModalHeader
            title={sent ? "Aporte enviado" : editing ? "Editar aporte" : "Aportar información"}
            onClose={onClose}
            action={
              sent ? null : (
                <Button
                  label={editing ? "Guardar" : "Enviar"}
                  size="sm"
                  disabled={!canSend && !busy}
                  loading={busy}
                  onPress={() => {
                    void send();
                  }}
                />
              )
            }
          />

          {sent ? (
            <SuccessState
              title="¡Gracias por aportar!"
              text={`Un administrador revisará tu información sobre ${placeName}. Cuando se apruebe, todos podrán verla.`}
            >
              {onSeeMine ? (
                <Button
                  label="Ver el estado en mi perfil"
                  icon="person-outline"
                  accessibilityLabel="Ver mis aportes"
                  onPress={onSeeMine}
                />
              ) : null}
              <Button label="Listo" variant="plain" onPress={onClose} className="mt-2" />
            </SuccessState>
          ) : (
            <ScrollView
              style={{ flex: 1 }}
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
              contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: 40 }}
            >
              <View className="flex-row items-center self-start rounded-full bg-grouped py-1.5 pl-2 pr-3">
                <Icon name="place" size={16} colorClassName="accent-brand" />
                <Text className="ml-1 min-w-0 shrink text-[13px] font-semibold text-ink" numberOfLines={1}>
                  {placeName}
                </Text>
              </View>

              {error ? <Notice tone="danger" text={error} className="mt-4" /> : null}

              <TextInput
                ref={inputRef}
                value={body}
                onChangeText={setBody}
                autoFocus
                multiline
                maxLength={BODY_MAX}
                editable={!busy}
                textAlignVertical="top"
                placeholder="¿Qué debería saber alguien que visita este espacio? Horarios, servicios, cómo entrar, consejos…"
                placeholderTextColorClassName="accent-faint"
                selectionColorClassName="accent-brand"
                cursorColorClassName="accent-brand"
                className="mt-4 min-h-44 font-sans text-[17px] leading-6.5 text-ink"
                style={{ margin: 0, padding: 0, includeFontPadding: false }}
                underlineColorAndroid="transparent"
                accessibilityLabel="Información del espacio"
              />

              <View className="mt-2 flex-row items-center justify-between">
                <Text className={`${T.caption} text-muted`}>
                  {trimmed.length > 0 && trimmed.length < BODY_MIN
                    ? `Escribe al menos ${BODY_MIN} caracteres`
                    : " "}
                </Text>
                <Text className={`${T.caption} ${nearLimit ? "font-semibold text-warning" : "text-muted"}`}>
                  {body.length}/{BODY_MAX}
                </Text>
              </View>

              <Text className={`${T.eyebrow} mb-2.5 mt-6 text-muted`}>Ideas para empezar</Text>
              <View className="flex-row flex-wrap">
                {SUGGESTIONS.map((item) => (
                  <PressableScale
                    key={item.label}
                    accessibilityRole="button"
                    accessibilityLabel={`Agregar ${item.label}`}
                    onPress={() => addSuggestion(item.label)}
                    haptic="select"
                    className="mb-2 mr-2 h-9 flex-row items-center rounded-full border border-hairline bg-surface px-3"
                  >
                    <Icon name={item.icon} size={16} colorClassName="accent-ink-2" />
                    <Text className="ml-1.5 text-[13px] font-semibold text-ink-2">{item.label}</Text>
                  </PressableScale>
                ))}
              </View>

              <Notice
                icon="verified-user"
                text="Un administrador revisa cada aporte antes de publicarlo. Mientras esté en revisión puedes editarlo desde tu perfil, y puedes eliminarlo cuando quieras."
                className="mt-6"
              />
            </ScrollView>
          )}
        </View>
      </ScopedTheme>
    </Modal>
  );
}
