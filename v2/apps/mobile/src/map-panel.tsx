import { router } from "expo-router";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type MapPanel = "map" | "tours" | "reports" | "assistant";

export type PlaceDetailsTarget = {
  code: string;
  title: string;
  subtitle: string | null;
  categories: string[];
  description: string | null;
  /** null si el catálogo aún no cargó. */
  official: boolean | null;
};

/**
 * Ficha abierta (o la última que se abrió). Vive fuera del contexto a propósito:
 * guardarla en estado re-renderizaba todo el mapa justo antes de abrir la ficha
 * y la animación arrancaba tarde. Tampoco se limpia al cerrar, para que la
 * pantalla no quede en blanco durante la salida.
 */
let lastPlaceDetails: PlaceDetailsTarget | null = null;

export function getPlaceDetails() {
  return lastPlaceDetails;
}

type MapPanelContextValue = {
  panel: MapPanel;
  setPanel: (panel: MapPanel) => void;
  openPlaceDetails: (target: PlaceDetailsTarget) => void;
  openProfile: () => void;
  /** Arma en el mapa la ruta hacia ese lugar (la ficha se cierra antes). */
  routeToPlace: (code: string) => void;
  registerRouteToPlace: (handler: (code: string) => void) => () => void;
};

const MapPanelContext = createContext<MapPanelContextValue | null>(null);

/** Evita apilar la misma pantalla dos veces por un doble toque. */
const PUSH_COOLDOWN_MS = 700;

export function MapPanelProvider({ children }: { children: ReactNode }) {
  const [panel, setPanel] = useState<MapPanel>("map");
  const lastPush = useRef(0);
  const routeHandler = useRef<(code: string) => void>(() => {});

  const canPush = () => {
    const now = Date.now();
    if (now - lastPush.current < PUSH_COOLDOWN_MS) return false;
    lastPush.current = now;
    return true;
  };

  const openPlaceDetails = useCallback((target: PlaceDetailsTarget) => {
    if (!canPush()) return;
    lastPlaceDetails = target;
    router.push({ pathname: "/place/[code]", params: { code: target.code } });
  }, []);

  const openProfile = useCallback(() => {
    if (!canPush()) return;
    router.push("/profile");
  }, []);

  const registerRouteToPlace = useCallback((handler: (code: string) => void) => {
    routeHandler.current = handler;
    return () => {
      routeHandler.current = () => {};
    };
  }, []);

  const routeToPlace = useCallback((code: string) => {
    routeHandler.current(code);
  }, []);

  const value = useMemo(
    () => ({
      panel,
      setPanel,
      openPlaceDetails,
      openProfile,
      routeToPlace,
      registerRouteToPlace,
    }),
    [panel, openPlaceDetails, openProfile, routeToPlace, registerRouteToPlace],
  );

  return <MapPanelContext.Provider value={value}>{children}</MapPanelContext.Provider>;
}

export function useMapPanel() {
  const ctx = useContext(MapPanelContext);
  if (!ctx) {
    throw new Error("useMapPanel debe usarse dentro de MapPanelProvider");
  }
  return ctx;
}
