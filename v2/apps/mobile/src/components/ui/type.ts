/**
 * Escala tipográfica (SN Pro en 400, 600 y 700). Los títulos van en 700 con
 * tracking negativo; el cuerpo en 400; el énfasis en 600. `numeric` alinea
 * cifras (tiempos, distancias, contadores) para que no bailen al cambiar.
 */
export const T = {
  largeTitle: "text-[30px] leading-[36px] font-bold tracking-[-0.6px]",
  title: "text-[22px] leading-7 font-bold tracking-[-0.4px]",
  title2: "text-[20px] leading-[25px] font-bold tracking-[-0.3px]",
  headline: "text-[17px] leading-[22px] font-semibold tracking-[-0.2px]",
  body: "font-sans text-[15px] leading-[22px]",
  bodyStrong: "text-[15px] leading-[22px] font-semibold",
  callout: "font-sans text-[14px] leading-5",
  calloutStrong: "text-[14px] leading-5 font-semibold",
  sub: "font-sans text-[13px] leading-[18px]",
  subStrong: "text-[13px] leading-[18px] font-semibold",
  caption: "font-sans text-[12px] leading-4",
  captionStrong: "text-[12px] leading-4 font-semibold",
  /** Etiquetas de la barra de pestañas y píldoras diminutas. */
  micro: "text-[11px] leading-[13px] font-semibold",
  /** Rótulo de sección dentro de un sheet: en frase normal, sin mayúsculas. */
  eyebrow: "text-[13px] leading-[18px] font-semibold",
  /** Cifra protagonista (tiempo de ruta). */
  display: "text-[28px] leading-[32px] font-bold tracking-[-0.8px]",
} as const;

/** Cifras tabulares: combinar con cualquier estilo de `T`. */
export const NUMERIC = { fontVariant: ["tabular-nums" as const] };
