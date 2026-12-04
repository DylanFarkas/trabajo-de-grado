import { assistantIntentSchema, type AssistantIntentResponse } from "@rutas/contracts";
import { Body, Controller, HttpCode, Inject, Post, UseGuards } from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import type { z } from "zod";

import { ApiException } from "../common/api-exception.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { ENV } from "../config/config.module.js";
import type { Env } from "../config/env.js";
import { buildSystemPrompt } from "./route-intent-prompt.js";

const DEEPSEEK_URL = "https://api.deepseek.com/chat/completions";
const DEEPSEEK_TIMEOUT_MS = 20_000;

type DeepSeekChatResponse = {
  choices?: Array<{ message?: { content?: string | null } }>;
  error?: { message?: string };
};

/**
 * Asistente de rutas: convierte el texto del usuario en un intent con ids del catálogo. La clave de
 * DeepSeek vive solo aquí. Cada pedido cuesta tokens, así que el límite por IP es más estricto.
 */
@Controller("assistant")
@UseGuards(ThrottlerGuard)
@Throttle({ default: { limit: 20, ttl: 60_000 } })
export class AssistantController {
  constructor(@Inject(ENV) private readonly env: Env) {}

  @Post("intent")
  @HttpCode(200)
  async intent(
    @Body(new ZodValidationPipe(assistantIntentSchema)) body: z.output<typeof assistantIntentSchema>,
  ): Promise<AssistantIntentResponse> {
    const apiKey = this.env.DEEPSEEK_API_KEY?.trim();
    if (!apiKey) {
      throw new ApiException(503, "assistant_not_configured", "El asistente no está configurado en el servidor.");
    }

    let response: Response;
    let payload: DeepSeekChatResponse;
    try {
      response = await fetch(DEEPSEEK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: this.env.DEEPSEEK_MODEL,
          messages: [
            { role: "system", content: buildSystemPrompt(body.catalog) },
            { role: "user", content: body.text },
          ],
          response_format: { type: "json_object" },
          temperature: 0.1,
          max_tokens: 400,
          stream: false,
        }),
        signal: AbortSignal.timeout(DEEPSEEK_TIMEOUT_MS),
      });
      payload = (await response.json()) as DeepSeekChatResponse;
    } catch {
      throw new ApiException(502, "assistant_failed", "El asistente no respondió. Inténtalo de nuevo.");
    }

    if (!response.ok) {
      throw new ApiException(502, "assistant_failed", payload.error?.message ?? `DeepSeek HTTP ${response.status}`);
    }
    const content = payload.choices?.[0]?.message?.content;
    if (!content) throw new ApiException(502, "assistant_failed", "El asistente no devolvió una respuesta");
    return { content };
  }
}
