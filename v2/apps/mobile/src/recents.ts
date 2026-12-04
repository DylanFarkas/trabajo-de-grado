import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "recent-places-v1";
const MAX_RECENTS = 6;

/**
 * Lugares elegidos hace poco en el buscador (claves de `CampusDestination`),
 * del más reciente al más antiguo. Solo vive en este teléfono.
 */
export function useRecentPlaces() {
  const [keys, setKeys] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (cancelled || !raw) return;
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) setKeys(parsed.filter((item): item is string => typeof item === "string"));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const remember = useCallback((key: string) => {
    setKeys((current) => {
      const next = [key, ...current.filter((item) => item !== key)].slice(0, MAX_RECENTS);
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setKeys([]);
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
  }, []);

  return { keys, remember, clear };
}
