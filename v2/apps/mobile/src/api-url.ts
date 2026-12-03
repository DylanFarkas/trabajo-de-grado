/**
 * URL base del API propio (sin barra final). En el teléfono usa la IP de tu computador en la red local,
 * por ejemplo http://192.168.1.20:4000; en el emulador de Android, http://10.0.2.2:4000.
 * Si falta, la app sigue con el GeoJSON, sin catálogo remoto ni sesión (como la v1 sin Supabase).
 */
export const API_URL: string | null = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, "") || null;
