import { Text, View } from "react-native";

import {
  CLOSURE_STATUS_LABEL,
  categoryLabel,
  timeAgo,
  type ActiveClosure,
} from "@/closures";
import { Icon } from "@/components/Icon";
import { MyReports } from "@/components/MyReports";
import { SnapSheet } from "@/components/SnapSheet";
import { Button } from "@/components/ui/Button";
import { Chip, EmptyState, SectionHeader } from "@/components/ui/parts";
import { PressableScale } from "@/components/ui/PressableScale";
import { SheetHeader } from "@/components/ui/SheetHeader";
import { T } from "@/components/ui/type";

type ReportsSheetProps = {
  bottomOffset: number;
  maxHeight: number;
  onHeight?: (height: number) => void;
  visible?: boolean;
  onExited?: () => void;
  signedIn: boolean;
  userId: string | null;
  closures: ActiveClosure[];
  onCreateRoadClosure: () => void;
  onOpenClosure: (closureId: number) => void;
  onSignIn: () => void;
};

/**
 * Tipos de reporte que acepta la app. Hoy solo existe el cierre de vías;
 * un tipo nuevo se suma a esta lista (con su flujo) sin tocar la pestaña.
 */
const REPORT_TYPES: {
  id: string;
  title: string;
  description: string;
  hint: string;
  icon: "block";
  available: boolean;
}[] = [
  {
    id: "road-closure",
    title: "Vía cerrada",
    description: "Un sendero, pasillo o vía del campus está bloqueado por una obra, un evento, una inundación o un daño.",
    hint: "Eliges los tramos tocándolos en el mapa",
    icon: "block",
    available: true,
  },
];

const STEPS = ["Elige los tramos en el mapa", "Describe qué pasa", "Quienes pasen cerca lo confirman"];

const STATUS_TONE: Record<ActiveClosure["status"], "neutral" | "warning" | "danger"> = {
  candidate: "neutral",
  provisional: "warning",
  confirmed: "danger",
};

function ActiveClosureRow({
  closure,
  onPress,
}: {
  closure: ActiveClosure;
  onPress: () => void;
}) {
  const segments =
    closure.segmentKeys.length === 1 ? "1 tramo" : `${closure.segmentKeys.length} tramos`;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Ver cierre: ${categoryLabel(closure.category)}, ${closure.description}`}
      onPress={onPress}
      scaleTo={0.98}
      className="mb-2.5 rounded-[20px] border border-hairline bg-surface p-3.5"
    >
      <View className="flex-row items-start">
        <View className="size-10 items-center justify-center rounded-full bg-brand-wash">
          <Icon name="block" size={19} colorClassName="accent-brand-ink" />
        </View>
        <View className="ml-3 min-w-0 flex-1">
          <Text className={`${T.body} text-ink`} numberOfLines={2}>
            {closure.description}
          </Text>
          <Text className={`${T.caption} mt-1 text-muted`} numberOfLines={1}>
            {categoryLabel(closure.category)} · {segments} · {timeAgo(closure.createdAt)}
            {closure.source === "admin" ? " · Universidad" : ""}
          </Text>
          <Chip label={CLOSURE_STATUS_LABEL[closure.status]} tone={STATUS_TONE[closure.status]} className="mt-2 self-start" />
        </View>
        <View className="ml-2 mt-2.5">
          <Icon name="chevron-right" size={20} colorClassName="accent-faint" />
        </View>
      </View>
    </PressableScale>
  );
}

export function ReportsSheet({
  bottomOffset,
  maxHeight,
  onHeight,
  visible,
  onExited,
  signedIn,
  userId,
  closures,
  onCreateRoadClosure,
  onOpenClosure,
  onSignIn,
}: ReportsSheetProps) {
  return (
    <SnapSheet
      bottomOffset={bottomOffset}
      maxHeight={maxHeight}
      onHeight={onHeight}
      visible={visible}
      onExited={onExited}
      header={({ expanded, toggle }) => (
        <SheetHeader
          title="Reportes"
          subtitle="Ayuda a que el mapa refleje cómo está el campus hoy"
          expanded={expanded}
          onToggle={toggle}
          toggleLabel="reportes"
        />
      )}
    >
      {!signedIn ? (
        <View className="mb-5 flex-row items-center rounded-[20px] bg-grouped p-3.5">
          <View className="size-10 items-center justify-center rounded-full bg-surface">
            <Icon name="lock-outline" size={19} colorClassName="accent-ink-2" />
          </View>
          <View className="ml-3 min-w-0 flex-1">
            <Text className="text-[14px] font-bold text-ink">Necesitas una cuenta para reportar</Text>
            <Text className={`${T.caption} mt-0.5 text-muted`}>
              Así la comunidad sabe quién avisa y puedes seguir tus reportes.
            </Text>
          </View>
          <Button
            label="Entrar"
            size="sm"
            accessibilityLabel="Iniciar sesión"
            onPress={onSignIn}
            className="ml-2"
          />
        </View>
      ) : null}

      <Text className={`${T.eyebrow} mb-2.5 text-muted`}>¿Qué quieres reportar?</Text>

      {REPORT_TYPES.map((type) => (
        <View key={type.id} className="rounded-3xl border border-hairline bg-surface p-4">
          <View className="flex-row items-start">
            <View className="size-11 items-center justify-center rounded-2xl bg-brand-wash">
              <Icon name={type.icon} size={22} colorClassName="accent-brand" />
            </View>
            <View className="ml-3 min-w-0 flex-1">
              <Text className={`${T.headline} text-ink`}>{type.title}</Text>
              <Text className={`${T.sub} mt-1 text-muted`}>{type.description}</Text>
            </View>
          </View>

          <View className="mt-4 rounded-2xl bg-grouped px-3.5 py-2.5">
            {STEPS.map((step, index) => (
              <View key={step} className="flex-row items-center py-1.5">
                <View className="size-5.5 items-center justify-center rounded-full bg-surface">
                  <Text className="text-[11px] font-extrabold text-ink">{index + 1}</Text>
                </View>
                <Text className={`${T.sub} ml-2.5 flex-1 text-ink-2`}>{step}</Text>
              </View>
            ))}
          </View>

          <Button
            label="Elegir tramo en el mapa"
            icon="add-location-alt"
            variant="brand"
            accessibilityLabel="Reportar vía cerrada: elegir tramos en el mapa"
            disabled={!type.available}
            onPress={onCreateRoadClosure}
            className="mt-4"
          />
          <Text className={`${T.caption} mt-2 text-center text-muted`}>
            {type.hint} · Sin aprobación previa
          </Text>
        </View>
      ))}

      <SectionHeader title="Vías cerradas ahora" count={closures.length} className="mb-3 mt-7" />

      {closures.length === 0 ? (
        <EmptyState
          icon="check-circle-outline"
          iconClassName="accent-success"
          title="Ninguna vía reportada como cerrada"
          text="Si encuentras un camino bloqueado, avisa arriba para que las rutas lo rodeen."
        />
      ) : (
        <View>
          {closures.map((closure) => (
            <ActiveClosureRow
              key={closure.id}
              closure={closure}
              onPress={() => onOpenClosure(closure.id)}
            />
          ))}
          <Text className={`${T.caption} text-muted`}>
            Toca un cierre para ver su detalle y confirmar si sigue cerrado o ya está abierto.
          </Text>
        </View>
      )}

      {signedIn && userId ? <MyReports userId={userId} /> : null}
    </SnapSheet>
  );
}
