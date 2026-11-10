/**
 * Escala tipográfica. El tracking se ajusta por tamaño: negativo en títulos,
 * neutro en cuerpo y un poco positivo en etiquetas pequeñas en mayúsculas.
 */
export const T = {
  largeTitle: "text-[28px] leading-[34px] font-extrabold tracking-[-0.6px]",
  title: "text-[22px] leading-7 font-extrabold tracking-[-0.4px]",
  title2: "text-[20px] leading-[26px] font-extrabold tracking-[-0.3px]",
  headline: "text-[17px] leading-[22px] font-bold tracking-[-0.2px]",
  body: "font-sans text-[15px] leading-[22px]",
  bodyStrong: "text-[15px] leading-[22px] font-semibold",
  sub: "font-sans text-[13px] leading-[18px]",
  subStrong: "text-[13px] leading-[18px] font-semibold",
  caption: "font-sans text-[12px] leading-4",
  eyebrow: "text-[11px] leading-[14px] font-bold uppercase tracking-[0.6px]",
} as const;
