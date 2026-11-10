import { useState } from "react";
import { Keyboard, Modal, Platform, ScrollView, Text, TextInput, View } from "react-native";
import { ScopedTheme } from "uniwind";

import {
  CLOSURE_CATEGORIES,
  CLOSURE_DESCRIPTION_MAX,
  CLOSURE_DESCRIPTION_MIN,
  CLOSURE_DURATIONS,
  type ClosureCategory,
} from "@/closures";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/ui/Button";
import { ModalHeader, Notice, SuccessState } from "@/components/ui/parts";
import { PressableScale } from "@/components/ui/PressableScale";
import { T } from "@/components/ui/type";
import { hapticSuccess } from "@/haptics";
import { formatDistance } from "@/routing/graph";

export type ClosureDraft = {
  category: ClosureCategory;
  description: string;
  estimatedHours: number | null;
};

type ClosureComposerProps = {
  visible: boolean;
  segmentCount: number;
  /** Nombre de la vía, si los tramos tienen uno. */
  placeLabel: string | null;
  onSite: boolean;
  /** Metros del usuario al tramo más cercano. */
  distanceM: number | null;
  simulated: boolean;
  onSubmit: (draft: ClosureDraft) => Promise<void>;
  onClose: () => void;
  onSeeMine?: () => void;
};

function OptionChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={onPress}
      haptic={on ? null : "select"}
      className={`mb-2 mr-2 h-9 justify-center rounded-full border px-3.5 ${
        on ? "border-ink bg-ink" : "border-hairline bg-surface"
      }`}
    >
      <Text className={`text-[13px] font-semibold ${on ? "text-on-ink" : "text-ink-2"}`}>{label}</Text>
    </PressableScale>
  );
}

export function ClosureComposer({
  visible,
  segmentCount,
  placeLabel,
  onSite,
  distanceM,
  simulated,
  onSubmit,
  onClose,
  onSeeMine,
}: ClosureComposerProps) {
  const [category, setCategory] = useState<ClosureCategory>("obra");
  const [hours, setHours] = useState<number | null>(null);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const trimmed = body.trim();
  const canSend = !busy && trimmed.length >= CLOSURE_DESCRIPTION_MIN;

  const send = async () => {
    if (!canSend) return;
    Keyboard.dismiss();
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ category, description: trimmed, estimatedHours: hours });
      hapticSuccess();
      setSent(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo enviar el reporte.");
    } finally {
      setBusy(false);
    }
  };

  const where = placeLabel ?? (segmentCount === 1 ? "1 tramo" : `${segmentCount} tramos`);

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
            title={sent ? "Reporte enviado" : "Reportar vía cerrada"}
            onClose={onClose}
            action={
              sent ? null : (
                <Button
                  label="Enviar"
                  size="sm"
                  variant="brand"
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
              title="¡Gracias por avisar!"
              text={
                onSite
                  ? "Las rutas ya intentan evitar este tramo. Cuando otras personas cerca lo confirmen, quedará cerrado para todos."
                  : "Quedó por confirmar. Empezará a desviar rutas cuando alguien que esté cerca lo valide."
              }
            >
              {onSeeMine ? (
                <Button label="Ver mis reportes" icon="flag" onPress={onSeeMine} />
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
              <View className="flex-row items-center self-start rounded-full bg-brand-wash py-1.5 pl-2 pr-3">
                <Icon name="block" size={16} colorClassName="accent-brand" />
                <Text className="ml-1 min-w-0 shrink text-[13px] font-semibold text-brand-ink" numberOfLines={1}>
                  {where}
                </Text>
              </View>

              <Notice
                tone={onSite ? "success" : "warning"}
                icon={onSite ? "my-location" : "location-searching"}
                title={
                  onSite
                    ? "Estás en el sitio"
                    : distanceM != null && Number.isFinite(distanceM)
                      ? `Estás a ${formatDistance(distanceM)} del tramo`
                      : "No sabemos dónde estás"
                }
                text={`${
                  onSite
                    ? "Tu reporte cuenta como testigo y desvía rutas de inmediato."
                    : "Tu reporte quedará por confirmar hasta que alguien cerca lo valide."
                }${simulated ? "\nModo prueba: tu posición es la ubicación de prueba o el punto A." : ""}`}
                className="mt-3"
              />

              {error ? <Notice tone="danger" text={error} className="mt-3" /> : null}

              <Text className={`${T.eyebrow} mb-2.5 mt-6 text-muted`}>¿Qué pasa?</Text>
              <View className="flex-row flex-wrap" accessibilityRole="radiogroup">
                {CLOSURE_CATEGORIES.map((item) => (
                  <OptionChip
                    key={item.id}
                    label={item.label}
                    on={item.id === category}
                    onPress={() => setCategory(item.id)}
                  />
                ))}
              </View>

              <Text className={`${T.eyebrow} mb-2.5 mt-4 text-muted`}>¿Cuánto crees que dure?</Text>
              <View className="flex-row flex-wrap" accessibilityRole="radiogroup">
                {CLOSURE_DURATIONS.map((item) => (
                  <OptionChip
                    key={item.label}
                    label={item.label}
                    on={item.hours === hours}
                    onPress={() => setHours(item.hours)}
                  />
                ))}
              </View>

              <Text className={`${T.eyebrow} mb-2.5 mt-4 text-muted`}>Cuéntanos qué ves</Text>
              <TextInput
                value={body}
                onChangeText={setBody}
                multiline
                maxLength={CLOSURE_DESCRIPTION_MAX}
                editable={!busy}
                textAlignVertical="top"
                placeholder="Ej.: vallas de obra cubren todo el sendero frente al edificio."
                placeholderTextColorClassName="accent-faint"
                selectionColorClassName="accent-brand"
                cursorColorClassName="accent-brand"
                className="min-h-28 rounded-2xl bg-grouped p-3.5 font-sans text-[16px] leading-6 text-ink"
                underlineColorAndroid="transparent"
                accessibilityLabel="Descripción del cierre"
              />
              <View className="mt-2 flex-row items-center justify-between">
                <Text className={`${T.caption} text-muted`}>
                  {trimmed.length > 0 && trimmed.length < CLOSURE_DESCRIPTION_MIN
                    ? `Escribe al menos ${CLOSURE_DESCRIPTION_MIN} caracteres`
                    : " "}
                </Text>
                <Text className={`${T.caption} text-muted`}>
                  {body.length}/{CLOSURE_DESCRIPTION_MAX}
                </Text>
              </View>

              <Notice
                icon="groups"
                text="No hace falta que un administrador lo apruebe: quienes pasen cerca podrán confirmar si sigue cerrada. Si nadie lo confirma, vence solo en pocas horas."
                className="mt-6"
              />
            </ScrollView>
          )}
        </View>
      </ScopedTheme>
    </Modal>
  );
}
