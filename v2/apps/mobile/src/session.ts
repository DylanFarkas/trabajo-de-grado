import type { AuthTokens, AuthUser } from "@rutas/contracts";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { API_URL } from "@/api-url";

/** Sesión guardada en el teléfono. Los tokens van al llavero (SecureStore), no a AsyncStorage. */
export type StoredSession = {
  accessToken: string;
  refreshToken: string;
  /** Epoch en ms en que vence el access token. */
  accessExpiresAt: number;
  user: AuthUser;
};

const STORAGE_KEY = "rutas-v2-session";
/** Se renueva el access token si le queda menos que esto. */
const REFRESH_MARGIN_MS = 60_000;

const storage = {
  get: () => (Platform.OS === "web" ? AsyncStorage.getItem(STORAGE_KEY) : SecureStore.getItemAsync(STORAGE_KEY)),
  set: (value: string) =>
    Platform.OS === "web" ? AsyncStorage.setItem(STORAGE_KEY, value) : SecureStore.setItemAsync(STORAGE_KEY, value),
  remove: () => (Platform.OS === "web" ? AsyncStorage.removeItem(STORAGE_KEY) : SecureStore.deleteItemAsync(STORAGE_KEY)),
};

let current: StoredSession | null = null;
let loading: Promise<StoredSession | null> | null = null;
let refreshing: Promise<StoredSession | null> | null = null;
const listeners = new Set<(session: StoredSession | null) => void>();

function emit() {
  for (const listener of listeners) listener(current);
}

/** Avisa cada vez que la sesión cambia (entrar, renovar, salir o vencer). */
export function onSessionChange(listener: (session: StoredSession | null) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function currentSession() {
  return current;
}

/** Lee la sesión guardada una sola vez por arranque. */
export function loadSession(): Promise<StoredSession | null> {
  loading ??= (async () => {
    try {
      const raw = await storage.get();
      const parsed = raw ? (JSON.parse(raw) as StoredSession) : null;
      current = parsed?.refreshToken && parsed.user?.id ? parsed : null;
    } catch {
      current = null;
    }
    return current;
  })();
  return loading;
}

export async function saveSession(tokens: AuthTokens): Promise<StoredSession> {
  current = {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    accessExpiresAt: Date.now() + tokens.expires_in * 1000,
    user: tokens.user,
  };
  await storage.set(JSON.stringify(current)).catch(() => {});
  emit();
  return current;
}

/** Actualiza el perfil guardado sin tocar los tokens. */
export async function updateSessionUser(user: AuthUser) {
  if (!current || current.user.id !== user.id) return;
  current = { ...current, user };
  await storage.set(JSON.stringify(current)).catch(() => {});
  emit();
}

export async function clearSession() {
  const had = current !== null;
  current = null;
  await storage.remove().catch(() => {});
  if (had) emit();
}

/**
 * Renueva la sesión con el refresh token. Una sola renovación a la vez: si dos peticiones la piden
 * en paralelo, comparten la misma promesa (el API detecta el reuso de un token ya rotado).
 * Si el API rechaza el token, la sesión se cierra. Sin red, la sesión se conserva y se lanza el error.
 */
export function refreshSession(): Promise<StoredSession | null> {
  refreshing ??= (async () => {
    try {
      const session = current ?? (await loadSession());
      if (!session || !API_URL) return null;
      const response = await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ refresh_token: session.refreshToken }),
      });
      if (response.status === 401 || response.status === 400) {
        await clearSession();
        return null;
      }
      if (!response.ok) throw new Error(`No se pudo renovar la sesión (${response.status}).`);
      return await saveSession((await response.json()) as AuthTokens);
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** Access token vigente, renovándolo si está por vencer. null si no hay sesión. */
export async function validAccessToken(): Promise<string | null> {
  const session = current ?? (await loadSession());
  if (!session) return null;
  if (session.accessExpiresAt - Date.now() > REFRESH_MARGIN_MS) return session.accessToken;
  const renewed = await refreshSession();
  return renewed?.accessToken ?? null;
}
