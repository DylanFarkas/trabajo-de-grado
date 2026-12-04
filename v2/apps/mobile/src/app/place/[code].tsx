import { useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useUniwind } from "uniwind";

import { PlaceDetailsScreen } from "@/components/PlaceDetailsScreen";
import { SlideOver } from "@/components/ui/SlideOver";
import { getPlaceDetails, type PlaceDetailsTarget } from "@/map-panel";

/** Ficha de un lugar. Sigue el tema del mapa: de noche es oscura. */
export default function PlaceRoute() {
  const { theme } = useUniwind();
  const { code } = useLocalSearchParams<{ code: string }>();
  const placeDetails = getPlaceDetails();

  // Un enlace directo no trae la ficha en el contexto: se arma lo mínimo y la
  // pantalla carga el resto (aportes) por su código.
  const target: PlaceDetailsTarget =
    placeDetails && placeDetails.code === code
      ? placeDetails
      : { code: String(code ?? ""), title: String(code ?? "Lugar"), subtitle: null, categories: [], description: null, official: null };

  return (
    <>
      <StatusBar style={theme === "dark" ? "light" : "dark"} />
      <SlideOver>
        <PlaceDetailsScreen key={target.code} target={target} />
      </SlideOver>
    </>
  );
}
