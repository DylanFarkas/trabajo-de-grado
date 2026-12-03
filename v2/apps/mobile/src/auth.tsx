import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { AuthTokens, AuthUser } from "@rutas/contracts";

import { api, ApiError, isApiConfigured } from "@/api";
import {
  clearSession,
  currentSession,
  loadSession,
  onSessionChange,
  saveSession,
  updateSessionUser,
  type StoredSession,
} from "@/session";

export type UserProfile = {
  id: string;
  email: string | null;
  fullName: string | null;
  avatarUrl: string | null;
  role: "user" | "admin";
};

type AuthContextValue = {
  session: StoredSession | null;
  profile: UserProfile | null;
  loading: boolean;
  busy: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName?: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const MISSING_API = "Falta la configuración del API en la app (EXPO_PUBLIC_API_URL).";

/** El API ya responde en español; otros errores (sin red, etc.) caen al texto de respaldo. */
function messageFromUnknown(error: unknown, fallback: string) {
  if (error instanceof ApiError) return error.message;
  const raw = error instanceof Error ? error.message.trim() : "";
  return raw || fallback;
}

function toProfile(user: AuthUser): UserProfile {
  return {
    id: user.id,
    email: user.email,
    fullName: user.full_name,
    avatarUrl: user.avatar_url,
    role: user.role === "admin" ? "admin" : "user",
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StoredSession | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  // Sin API configurado no hay nada que cargar.
  const [loading, setLoading] = useState(isApiConfigured);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadedUserId = useRef<string | null>(null);

  const applySession = useCallback(async (next: StoredSession | null) => {
    setSession(next);
    if (!next) {
      loadedUserId.current = null;
      setProfile(null);
      return;
    }

    setProfile(toProfile(next.user));

    if (loadedUserId.current === next.user.id) return;
    loadedUserId.current = next.user.id;

    try {
      // Perfil al día (nombre o rol pudieron cambiar desde otro dispositivo o el CLI).
      const user = await api<AuthUser>("/auth/me", { auth: "required" });
      await updateSessionUser(user);
    } catch {
      // Sin red se queda el perfil guardado con la sesión.
    }
  }, []);

  useEffect(() => {
    if (!isApiConfigured()) return;

    let cancelled = false;
    void loadSession().then((stored) => {
      if (cancelled) return;
      void applySession(stored).finally(() => {
        if (!cancelled) setLoading(false);
      });
    });

    const unsubscribe = onSessionChange((next) => {
      void applySession(next);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [applySession]);

  const signIn = useCallback(async (email: string, password: string) => {
    setError(null);
    if (!isApiConfigured()) {
      setError(MISSING_API);
      return;
    }

    setBusy(true);
    try {
      const tokens = await api<AuthTokens>("/auth/login", {
        method: "POST",
        body: { email: email.trim().toLowerCase(), password, client: "mobile" },
      });
      await saveSession(tokens);
    } catch (caught) {
      setError(messageFromUnknown(caught, "No se pudo iniciar sesión."));
    } finally {
      setBusy(false);
    }
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName?: string) => {
    setError(null);
    if (!isApiConfigured()) {
      setError(MISSING_API);
      return;
    }

    const name = fullName?.trim();
    setBusy(true);
    try {
      // Sin confirmación de correo: el registro ya deja la sesión iniciada.
      const tokens = await api<AuthTokens>("/auth/register", {
        method: "POST",
        body: { email: email.trim().toLowerCase(), password, full_name: name || null, client: "mobile" },
      });
      await saveSession(tokens);
    } catch (caught) {
      setError(messageFromUnknown(caught, "No se pudo crear la cuenta."));
    } finally {
      setBusy(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setError(null);
    const stored = currentSession();
    try {
      if (stored) {
        await api("/auth/logout", { method: "POST", body: { refresh_token: stored.refreshToken }, timeoutMs: 5_000 });
      }
    } catch {
      // Sin red igual se cierra en el teléfono; el refresh token vence solo.
    } finally {
      await clearSession();
    }
  }, []);

  const value = useMemo(
    () => ({
      session,
      profile,
      loading,
      busy,
      error,
      signIn,
      signUp,
      signOut,
    }),
    [session, profile, loading, busy, error, signIn, signUp, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth debe usarse dentro de AuthProvider");
  }
  return value;
}
