import type { SFSymbol } from "expo-symbols";

/**
 * Registro de iconos de la app. La clave es el nombre que usan los componentes
 * (el mismo de Material Icons que ya tenían); cada entrada dice qué SF Symbol
 * se dibuja en iOS y qué Material Symbol en Android.
 *
 * - `iosFill`: variante rellena para el estado activo (pestañas, segmentos).
 * - `fill`: en Android dibuja siempre la versión rellena del símbolo.
 *
 * Para sumar un icono: agrega la entrada aquí y corre
 * `node scripts/build-icon-glyphs.mjs` para regenerar `glyphs.ts`.
 */
export type IconDef = {
  ios: SFSymbol;
  iosFill?: SFSymbol;
  android: string;
  fill?: boolean;
};

export const ICONS = {
  // Navegación y pestañas
  map: { ios: "map", iosFill: "map.fill", android: "map" },
  route: {
    ios: "point.topleft.down.to.point.bottomright.curvepath",
    iosFill: "point.topleft.down.to.point.bottomright.curvepath.fill",
    android: "route",
  },
  flag: { ios: "flag", iosFill: "flag.fill", android: "flag" },
  "auto-awesome": { ios: "sparkles", android: "auto_awesome" },
  person: { ios: "person", iosFill: "person.fill", android: "person" },
  "person-outline": { ios: "person", android: "person" },
  "arrow-back": { ios: "chevron.backward", android: "arrow_back" },
  "arrow-forward": { ios: "arrow.right", android: "arrow_forward" },
  "arrow-upward": { ios: "arrow.up", android: "arrow_upward" },
  "chevron-right": { ios: "chevron.right", android: "chevron_right" },
  "expand-less": { ios: "chevron.up", android: "expand_less" },
  "expand-more": { ios: "chevron.down", android: "expand_more" },
  close: { ios: "xmark", android: "close" },
  check: { ios: "checkmark", android: "check" },
  search: { ios: "magnifyingglass", android: "search" },
  "search-off": { ios: "questionmark.circle", android: "search_off" },
  history: { ios: "clock.arrow.circlepath", android: "history" },
  share: { ios: "square.and.arrow.up", android: "share" },
  refresh: { ios: "arrow.clockwise", android: "refresh" },
  undo: { ios: "arrow.uturn.backward", android: "undo" },

  // Mapa, ubicación y rutas
  "near-me": { ios: "location.fill", android: "near_me", fill: true },
  "my-location": { ios: "location", android: "my_location" },
  "location-searching": { ios: "location.magnifyingglass", android: "location_searching" },
  place: { ios: "mappin", android: "location_on" },
  "add-location-alt": { ios: "mappin.and.ellipse", android: "add_location_alt" },
  "trip-origin": { ios: "smallcircle.filled.circle", android: "trip_origin" },
  "swap-vert": { ios: "arrow.up.arrow.down", android: "swap_vert" },
  "touch-app": { ios: "hand.tap", android: "touch_app" },
  "directions-walk": { ios: "figure.walk", android: "directions_walk" },
  "directions-bike": { ios: "bicycle", android: "directions_bike" },
  "directions-car": { ios: "car", iosFill: "car.fill", android: "directions_car" },
  "two-wheeler": { ios: "scooter", android: "two_wheeler" },
  "play-arrow": { ios: "play.fill", android: "play_arrow", fill: true },
  block: { ios: "nosign", android: "block" },
  "brightness-auto": { ios: "circle.lefthalf.filled", android: "brightness_auto" },
  "light-mode": { ios: "sun.max", iosFill: "sun.max.fill", android: "light_mode" },
  "dark-mode": { ios: "moon", iosFill: "moon.fill", android: "dark_mode" },
  lightbulb: { ios: "lightbulb", iosFill: "lightbulb.fill", android: "lightbulb" },
  "lightbulb-outline": { ios: "lightbulb", android: "lightbulb" },

  // Lugares y espacios
  wc: { ios: "toilet", android: "wc" },
  woman: { ios: "figure.stand.dress", android: "woman" },
  man: { ios: "figure.stand", android: "man" },
  "local-parking": { ios: "parkingsign", android: "local_parking" },
  "sports-soccer": { ios: "soccerball", android: "sports_soccer" },
  "local-library": { ios: "books.vertical", android: "local_library" },
  star: { ios: "star.fill", android: "star", fill: true },
  "star-border": { ios: "star", android: "star" },
  verified: { ios: "checkmark.seal.fill", android: "verified", fill: true },
  forum: { ios: "bubble.left.and.bubble.right", android: "forum" },
  schedule: { ios: "clock", android: "schedule" },
  "room-service": { ios: "storefront", android: "room_service" },
  accessible: { ios: "figure.roll", android: "accessible" },
  "door-front": { ios: "door.left.hand.open", android: "door_front" },

  // Estados y avisos
  "info-outline": { ios: "info.circle", android: "info" },
  "error-outline": { ios: "exclamationmark.circle", android: "error" },
  "check-circle-outline": { ios: "checkmark.circle", android: "check_circle" },
  "check-circle": { ios: "checkmark.circle.fill", android: "check_circle", fill: true },
  cancel: { ios: "xmark.circle.fill", android: "cancel", fill: true },
  "wifi-off": { ios: "wifi.slash", android: "wifi_off" },
  timer: { ios: "timer", android: "timer" },
  "timer-off": { ios: "clock.badge.xmark", android: "timer_off" },
  "how-to-vote": { ios: "hand.thumbsup", android: "how_to_vote" },
  groups: { ios: "person.3", android: "groups" },

  // Cuenta y edición
  "edit-note": { ios: "square.and.pencil", android: "edit_note" },
  edit: { ios: "pencil", android: "edit" },
  "delete-outline": { ios: "trash", android: "delete" },
  visibility: { ios: "eye", android: "visibility" },
  "visibility-off": { ios: "eye.slash", android: "visibility_off" },
  shield: { ios: "checkmark.shield", android: "shield" },
  "verified-user": { ios: "checkmark.shield", android: "verified_user" },
  "lock-outline": { ios: "lock", android: "lock" },
  logout: { ios: "rectangle.portrait.and.arrow.right", android: "logout" },
  school: { ios: "graduationcap", android: "school" },
  "map-pin-circle": { ios: "mappin.circle", android: "pin_drop" },
} as const satisfies Record<string, IconDef>;

export type IconName = keyof typeof ICONS;
