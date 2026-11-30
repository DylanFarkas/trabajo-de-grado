import { StatusBar } from "expo-status-bar";
import { Platform } from "react-native";
import { ScopedTheme } from "uniwind";

import { ProfileScreen } from "@/components/ProfileScreen";

/** Perfil: se abre como hoja modal desde el avatar del buscador. */
export default function ProfileRoute() {
  return (
    <ScopedTheme theme="light">
      <StatusBar style={Platform.OS === "ios" ? "light" : "dark"} />
      <ProfileScreen />
    </ScopedTheme>
  );
}
