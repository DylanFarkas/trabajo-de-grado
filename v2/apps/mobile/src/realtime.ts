import { API_URL } from "@/api-url";

const MIN_BACKOFF_MS = 1_000;
const MAX_BACKOFF_MS = 30_000;

/** ws:// o wss:// del mismo host que el API. */
function socketUrl(): string | null {
  if (!API_URL) return null;
  return `${API_URL.replace(/^http/i, "ws")}/ws`;
}

/**
 * Avisos de cambios en cierres por el WebSocket del API (reemplaza el Broadcast de Supabase).
 * El aviso no trae datos: `onChange` solo dispara una lectura nueva. Si la conexión se cae, se
 * reintenta con espera creciente y, al reconectar, se avisa igual por si se perdió un cambio.
 * Devuelve la función para cancelar la suscripción.
 */
export function subscribeClosureChanges(onChange: () => void): () => void {
  const url = socketUrl();
  if (!url) return () => {};

  let socket: WebSocket | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let backoff = MIN_BACKOFF_MS;
  let connectedBefore = false;
  let stopped = false;

  const connect = () => {
    if (stopped) return;
    socket = new WebSocket(url);

    socket.onopen = () => {
      backoff = MIN_BACKOFF_MS;
      if (connectedBefore) onChange();
      connectedBefore = true;
    };

    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(String(event.data)) as { event?: string };
        if (message.event === "closures_changed") onChange();
      } catch {
        // Mensaje que no es del API: se ignora.
      }
    };

    socket.onclose = () => {
      socket = null;
      if (stopped) return;
      retryTimer = setTimeout(connect, backoff);
      backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
    };

    // onclose llega después de onerror; ahí se programa el reintento.
    socket.onerror = () => {};
  };

  connect();

  return () => {
    stopped = true;
    if (retryTimer) clearTimeout(retryTimer);
    socket?.close();
    socket = null;
  };
}
