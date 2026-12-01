import { StatusBar } from "expo-status-bar";
import { Platform } from "react-native";
import { useUniwind } from "uniwind";

import { ProfileScreen } from "@/components/ProfileScreen";

/** Perfil: se abre como hoja modal desde el avatar del buscador. Sigue el tema del mapa. */
export default function ProfileRoute() {
  const { theme } = useUniwind();
  // En iOS la hoja modal deja ver arriba el mapa oscurecido: barra clara.
  const style = Platform.OS === "ios" || theme === "dark" ? "light" : "dark";
  return (
    <>
      <StatusBar style={style} />
      <ProfileScreen />
    </>
  );
}
