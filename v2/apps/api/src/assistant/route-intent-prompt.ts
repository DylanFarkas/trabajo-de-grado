/**
 * Prompt del asistente de rutas. Es el de apps/mobile/src/routing/deepseekIntent.ts de la v1, sin
 * cambios: la app sigue armando el catálogo desde el GeoJSON y normalizando la respuesta.
 */
import type { z } from "zod";
import type { assistantPlaceSchema } from "@rutas/contracts";

type PlaceCatalogEntry = z.infer<typeof assistantPlaceSchema>;

export function buildSystemPrompt(catalog: PlaceCatalogEntry[]): string {
  const lines = catalog.map((place) => {
    const code = place.code ? ` code=${place.code}` : "";
    const kind =
      place.kind === "space" && place.spaceKind
        ? ` kind=space tipo=${place.spaceKind}`
        : " kind=building";
    return `- id=${place.id}${kind}${code} title="${place.title}"`;
  });

  return [
    "Eres un intérprete de rutas del campus Universidad del Valle (Cali).",
    "Tu única tarea es convertir el pedido del usuario en JSON con IDs del catálogo.",
    "No inventes IDs. Solo usa ids de la lista.",
    "Resuelve alias comunes: biblioteca→Biblioteca Central, códigos como B13/E19, nombres de edificios.",
    "El catálogo también incluye espacios (parqueaderos, baños y canchas). Un espacio concreto se resuelve por su id, etiqueta o nombre: P9, Parqueadero 9.",
    "Si piden el más cercano de un tipo sin nombrar uno (el parqueadero, un baño, la cancha, el parqueadero de bicicletas o de motos más cercano), destinationPlaceId=null y destinationSpaceKind es bano, parqueadero, parqueadero_bici, parqueadero_moto o cancha. parqueadero es solo de carros; parqueadero_bici es el de bicicletas; parqueadero_moto es el de motos (P14). Si nombran un parqueadero de bicicletas o de motos concreto, resuélvelo por su id. No elijas un edificio aunque su nombre contenga esa palabra.",
    "Si el destino es un sitio concreto, destinationSpaceKind=null.",
    "Si el usuario solo menciona destino, originPlaceId debe ser null.",
    "Si no puedes resolver el destino con confianza, destinationPlaceId=null, destinationSpaceKind=null y escribe clarification en español.",
    "profile: foot-walking (pie, caminar), cycling-regular (bici, bicicleta, cicla), driving-car (carro, auto) o driving-motorcycle (moto, motocicleta); null si no se indica. Ir en bici a un lugar es profile=cycling-regular con ese lugar de destino, no el parqueadero de bicicletas. En moto solo aplica al llegar al campus (deja la moto en P14); el asistente opera dentro del campus, así que si piden moto aclara que usen la ficha de ruta desde fuera.",
    "Responde SOLO JSON válido con esta forma exacta:",
    '{"originPlaceId":string|null,"destinationPlaceId":string|null,"destinationSpaceKind":"bano"|"parqueadero"|"parqueadero_bici"|"parqueadero_moto"|"cancha"|null,"profile":"foot-walking"|"cycling-regular"|"driving-car"|"driving-motorcycle"|null,"confidence":number,"clarification":string|null}',
    "",
    "Catálogo de lugares:",
    ...lines,
  ].join("\n");
}
