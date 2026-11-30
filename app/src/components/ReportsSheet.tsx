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
import { CONTINUOUS } from "@/components/ui/Surface";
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

const STATUS_TONE: Record<ActiveClosure["status"], "neutral" | "warning" | "danger"> = {
  candidate: "neutral",
  provisional: "warning",
  confirmed: "danger",
};

function ActiveClosureRow({
  closure,
  onPress,
  divider,
}: {
  closure: ActiveClosure;
  onPress: () => void;
  divider: boolean;
}) {
  const segments = closure.segmentKeys.length === 1 ? "1 tramo" : `${closure.segmentKeys.length} tramos`;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Ver cierre: ${categoryLabel(closure.category)}, ${closure.description}`}
      onPress={onPress}
      scaleTo={0.98}
      className="flex-row items-start pl-3.5"
    >
      <View className="mt-3.5 size-9 items-center justify-center rounded-full bg-brand-wash">
        <Icon name="block" size={18} colorClassName="accent-brand-ink" />
      </View>
      <View
        className={`ml-3 min-w-0 flex-1 flex-row items-start py-3.5 pr-3.5 ${divider ? "border-t border-hairline" : ""}`}
      >
        <View className="min-w-0 flex-1">
          <Text className={`${T.bodyStrong} text-ink`} numberOfLines={2}>
            {closure.description}
          </Text>
          <Text className={`${T.caption} mt-1 text-muted`} numberOfLines={1}>
            {categoryLabel(closure.category)} · {segments} · {timeAgo(closure.createdAt)}
            {closure.source === "admin" ? " · Universidad" : ""}
          </Text>
          <Chip
            label={CLOSURE_STATUS_LABEL[closure.status]}
            tone={STATUS_TONE[closure.status]}
            className="mt-2 self-start"
          />
        </View>
        <View className="ml-2 mt-2">
          <Icon name="chevron-right" size={18} colorClassName="accent-faint" weight="semibold" />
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
        />
      )}
    >
      <View className="bg-grouped p-4" style={{ borderRadius: 22, ...CONTINUOUS }}>
        <View className="flex-row items-center">
          <View className="size-11 items-center justify-center bg-brand-wash" style={{ borderRadius: 14, ...CONTINUOUS }}>
            <Icon name="block" size={22} colorClassName="accent-brand" weight="semibold" />
          </View>
          <View className="ml-3 min-w-0 flex-1">
            <Text className={`${T.headline} text-ink`}>Vía cerrada</Text>
            <Text className={`${T.sub} mt-0.5 text-muted`}>
              Obra, evento, inundación o daño que bloquea un camino
            </Text>
          </View>
        </View>
        <Button
          label={signedIn ? "Marcar en el mapa" : "Entrar para reportar"}
          icon={signedIn ? "add-location-alt" : "person-outline"}
          variant={signedIn ? "brand" : "primary"}
          accessibilityLabel={
            signedIn ? "Reportar vía cerrada: elegir tramos en el mapa" : "Inicia sesión para reportar una vía cerrada"
          }
          onPress={signedIn ? onCreateRoadClosure : onSignIn}
          className="mt-4"
        />
        <Text className={`${T.caption} mt-2.5 text-center text-muted`}>
          {signedIn
            ? "Quienes pasen cerca lo confirman. Las rutas lo evitan al instante."
            : "Con una cuenta la comunidad sabe quién avisa y puedes seguir tus reportes."}
        </Text>
      </View>

      <SectionHeader title="Vías cerradas ahora" count={closures.length} className="mb-3 mt-7" />

      {closures.length === 0 ? (
        <EmptyState
          icon="check-circle-outline"
          iconClassName="accent-success"
          title="Todo despejado"
          text="Nadie ha reportado vías cerradas. Si encuentras un camino bloqueado, avisa arriba para que las rutas lo rodeen."
        />
      ) : (
        <View>
          <View className="overflow-hidden bg-grouped" style={{ borderRadius: 20, ...CONTINUOUS }}>
            {closures.map((closure, index) => (
              <ActiveClosureRow
                key={closure.id}
                closure={closure}
                divider={index > 0}
                onPress={() => onOpenClosure(closure.id)}
              />
            ))}
          </View>
          <Text className={`${T.caption} mt-2 px-1 text-muted`}>
            Toca un cierre para confirmar si sigue cerrado o ya está abierto.
          </Text>
        </View>
      )}

      {signedIn && userId ? <MyReports userId={userId} /> : null}
    </SnapSheet>
  );
}
