import { useState } from "react";
import { ActivityIndicator, Modal, Platform, ScrollView, Text, View } from "react-native";
import { ScopedTheme } from "uniwind";

import {
  CLOSURE_STATUS_LABEL,
  categoryLabel,
  timeAgo,
  type ActiveClosure,
  type ClosureVote,
} from "@/closures";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/ui/Button";
import { Chip, ModalHeader, Notice } from "@/components/ui/parts";
import { PressableScale } from "@/components/ui/PressableScale";
import { T } from "@/components/ui/type";
import { formatDistance } from "@/routing/graph";

type ClosureDetailProps = {
  closure: ActiveClosure | null;
  myVote: ClosureVote | null;
  signedIn: boolean;
  onSite: boolean;
  distanceM: number | null;
  simulated: boolean;
  onVote: (vote: ClosureVote) => Promise<void>;
  onSignIn: () => void;
  onClose: () => void;
};

const STATUS_TONE: Record<ActiveClosure["status"], "neutral" | "warning" | "danger"> = {
  candidate: "neutral",
  provisional: "warning",
  confirmed: "danger",
};

function expiresLabel(iso: string): string {
  const minutes = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
  if (!Number.isFinite(minutes) || minutes <= 0) return "vence en cualquier momento";
  if (minutes < 60) return `vence en ${minutes} min si nadie lo confirma`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `vence en ${hours} h si nadie lo confirma`;
  return `vence en ${Math.round(hours / 24)} d`;
}

function FactRow({ icon, text, first = false }: { icon: "schedule" | "timer" | "how-to-vote"; text: string; first?: boolean }) {
  return (
    <View className={`flex-row items-center py-3 ${first ? "" : "border-t border-hairline"}`}>
      <Icon name={icon} size={18} colorClassName="accent-muted" />
      <Text className={`${T.sub} ml-3 flex-1 text-ink-2`}>{text}</Text>
    </View>
  );
}

export function ClosureDetail({
  closure,
  myVote,
  signedIn,
  onSite,
  distanceM,
  simulated,
  onVote,
  onSignIn,
  onClose,
}: ClosureDetailProps) {
  const [busy, setBusy] = useState<ClosureVote | null>(null);
  const [error, setError] = useState<string | null>(null);

  const vote = async (choice: ClosureVote) => {
    setBusy(choice);
    setError(null);
    try {
      await onVote(choice);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo guardar tu voto.");
    } finally {
      setBusy(null);
    }
  };

  const admin = closure?.source === "admin";

  return (
    <Modal
      visible={closure != null}
      animationType="slide"
      presentationStyle={Platform.OS === "ios" ? "pageSheet" : "fullScreen"}
      onRequestClose={onClose}
    >
      <ScopedTheme theme="light">
        <View className="flex-1 bg-surface">
          <ModalHeader title="Vía cerrada" onClose={onClose} />

          {closure ? (
            <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: 40 }}>
              <View className="flex-row flex-wrap items-center">
                <Chip label={CLOSURE_STATUS_LABEL[closure.status]} tone={STATUS_TONE[closure.status]} className="mr-2" />
                <Text className="text-[13px] font-semibold text-muted">
                  {categoryLabel(closure.category)}
                  {admin ? " · Universidad" : ""}
                </Text>
              </View>

              <Text className="mt-4 text-[20px] font-bold leading-7 tracking-[-0.3px] text-ink">
                {closure.description}
              </Text>

              <View className="mt-5 rounded-2xl bg-grouped px-4">
                <FactRow
                  first
                  icon="schedule"
                  text={`Reportado ${timeAgo(closure.createdAt)}${
                    closure.lastConfirmedAt ? ` · última confirmación ${timeAgo(closure.lastConfirmedAt)}` : ""
                  }`}
                />
                <FactRow
                  icon="timer"
                  text={admin ? `Cierre oficial · ${expiresLabel(closure.expiresAt)}` : expiresLabel(closure.expiresAt)}
                />
                {!admin ? (
                  <FactRow
                    icon="how-to-vote"
                    text={`${closure.confirmScore} puntos a favor · ${closure.denyScore} en contra · se confirma con 6`}
                  />
                ) : null}
              </View>

              {error ? <Notice tone="danger" text={error} className="mt-4" /> : null}

              {admin ? null : closure.mine ? (
                <Notice
                  icon="person-outline"
                  text="Este es tu reporte. Otras personas que pasen cerca lo confirmarán o dirán que ya está abierta."
                  className="mt-6"
                />
              ) : !signedIn ? (
                <View className="mt-6 flex-row items-center rounded-2xl border border-hairline p-4">
                  <View className="min-w-0 flex-1 pr-3">
                    <Text className="text-[15px] font-bold text-ink">¿Pasas por aquí?</Text>
                    <Text className={`${T.sub} mt-0.5 text-muted`}>Inicia sesión para confirmar si sigue cerrada.</Text>
                  </View>
                  <Button label="Entrar" size="md" accessibilityLabel="Iniciar sesión" onPress={onSignIn} />
                </View>
              ) : (
                <View className="mt-7">
                  <Text className={`${T.headline} text-ink`}>¿Sigue cerrada?</Text>
                  <Text className={`${T.sub} mt-1 text-muted`}>
                    {onSite
                      ? "Estás cerca: tu voto vale doble."
                      : distanceM != null && Number.isFinite(distanceM)
                        ? `Estás a ${formatDistance(distanceM)}: tu voto cuenta, pero vale más en el sitio.`
                        : "Tu voto vale más si estás en el sitio."}
                  </Text>
                  {simulated ? (
                    <Text className={`${T.caption} mt-1 text-muted`}>
                      Modo prueba: validando como si estuvieras en la ubicación de prueba o el punto A.
                    </Text>
                  ) : null}
                  <View className="mt-3 flex-row">
                    {(
                      [
                        { id: "still_closed", label: "Sigue cerrada", icon: "block" },
                        { id: "now_open", label: "Ya está abierta", icon: "check-circle-outline" },
                      ] as const
                    ).map((option, index) => {
                      const on = myVote === option.id;
                      return (
                        <PressableScale
                          key={option.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected: on, busy: busy === option.id }}
                          accessibilityLabel={option.label}
                          disabled={busy != null}
                          haptic="tap"
                          onPress={() => {
                            void vote(option.id);
                          }}
                          className={`h-12 flex-1 flex-row items-center justify-center rounded-2xl ${
                            index > 0 ? "ml-2" : ""
                          } ${on ? "bg-ink" : "border border-hairline bg-surface"}`}
                        >
                          {busy === option.id ? (
                            <ActivityIndicator size="small" colorClassName={on ? "accent-on-ink" : "accent-ink"} />
                          ) : (
                            <>
                              <Icon name={option.icon} size={18} colorClassName={on ? "accent-on-ink" : "accent-ink"} />
                              <Text className={`ml-1.5 text-[14px] font-bold ${on ? "text-on-ink" : "text-ink"}`}>
                                {option.label}
                              </Text>
                            </>
                          )}
                        </PressableScale>
                      );
                    })}
                  </View>
                  {myVote ? (
                    <Text className={`${T.caption} mt-2 text-muted`}>
                      Ya votaste. Puedes cambiar tu voto si la situación cambió.
                    </Text>
                  ) : null}
                </View>
              )}
            </ScrollView>
          ) : null}
        </View>
      </ScopedTheme>
    </Modal>
  );
}
