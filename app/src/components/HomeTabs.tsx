import { Keyboard, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/Icon";
import { PressableScale } from "@/components/ui/PressableScale";
import { hapticSelect } from "@/haptics";
import { useMapPanel } from "@/map-panel";

export type HomeTab = "map" | "tours" | "reports" | "assistant" | "profile";

const TAB_CONTENT_HEIGHT = 56;
const TAB_TOP_PADDING = 6;

const TABS: {
  id: HomeTab;
  label: string;
  icon: "map" | "route" | "flag" | "auto-awesome" | "person";
}[] = [
  { id: "map", label: "Mapa", icon: "map" },
  { id: "tours", label: "Recorridos", icon: "route" },
  { id: "assistant", label: "Asistente", icon: "auto-awesome" },
  { id: "reports", label: "Reportes", icon: "flag" },
  { id: "profile", label: "Perfil", icon: "person" },
];

export function homeTabBarHeight(bottomInset: number) {
  return TAB_CONTENT_HEIGHT + TAB_TOP_PADDING + Math.max(bottomInset, 8);
}

export function HomeTabs() {
  const insets = useSafeAreaInsets();
  const { panel, selectMapTab, profileOpen, setProfileOpen, placeDetails, closePlaceDetails } = useMapPanel();
  const tab: HomeTab = profileOpen ? "profile" : panel;

  const onChange = (next: HomeTab) => {
    Keyboard.dismiss();
    if (next !== tab) hapticSelect();

    if (next === "profile") {
      setProfileOpen(!profileOpen);
      return;
    }

    if (placeDetails) closePlaceDetails();

    if (profileOpen) {
      setProfileOpen(false);
      if (next !== panel) {
        selectMapTab(next);
      }
      return;
    }

    selectMapTab(next);
  };

  return (
    <View
      className="flex-row items-end border-t border-hairline bg-surface px-1"
      style={{
        height: homeTabBarHeight(insets.bottom),
        paddingTop: TAB_TOP_PADDING,
        paddingBottom: Math.max(insets.bottom, 8),
      }}
      accessibilityRole="tablist"
    >
      {TABS.map((item) => {
        const active = tab === item.id;
        return (
          <PressableScale
            key={item.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.label}
            onPress={() => onChange(item.id)}
            scaleTo={0.92}
            className="h-14 flex-1 items-center justify-center"
          >
            <View className={`h-8 w-14 items-center justify-center rounded-full`}>
              <Icon name={item.icon} size={22} colorClassName={active ? "accent-ink" : "accent-faint"} />
            </View>
            <Text
              className={`mt-0.5 text-[11px] ${active ? "font-bold text-ink" : "font-medium text-muted"}`}
              numberOfLines={1}
            >
              {item.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}
