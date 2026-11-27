// Server-only helper for calling Google AI Studio (Gemini) through the connector gateway.
const GATEWAY_URL = "https://connector-gateway.lovable.dev/udc_google_ai_studio";

export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

export type GeminiResult<T> = { ok: true; value: T } | { ok: false; error: string };

type GenerateOptions = {
  model: string;
  system: string;
  parts: GeminiPart[];
  schema: Record<string, unknown>;
  /** Gemini 3 reasoning effort. */
  thinkingLevel: "minimal" | "medium" | "high";
  maxOutputTokens?: number;
};

const FATAL = /clave|límite|no está conectado/i;

/** Retries transient failures (timeouts, 5xx, cut-off JSON) silently before giving up. */
export async function generateJson<T>(opts: GenerateOptions): Promise<GeminiResult<T>> {
  let last: GeminiResult<T> = { ok: false, error: "Kero no pudo terminar. Inténtalo de nuevo." };
  for (let attempt = 0; attempt < 3; attempt++) {
    last = await generateJsonOnce<T>(opts);
    if (last.ok || FATAL.test(last.error)) return last;
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
  return last;
}

async function generateJsonOnce<T>(opts: GenerateOptions): Promise<GeminiResult<T>> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["UDC_GOOGLE_AI_STUDIO_API_KEY"];
  if (!lovableKey || !connectionKey) {
    return { ok: false, error: "Kero no está conectado a Google AI Studio todavía." };
  }

  let response: Response;
  try {
    response = await fetch(`${GATEWAY_URL}/v1beta/models/${opts.model}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": connectionKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.system }] },
        contents: [{ role: "user", parts: opts.parts }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: opts.schema,
          maxOutputTokens: opts.maxOutputTokens ?? 8192,
          thinkingConfig: { thinkingLevel: opts.thinkingLevel },
        },
      }),
    });
  } catch (error) {
    console.error("Gemini request failed", error);
    return { ok: false, error: "No se pudo contactar con Google AI Studio. Inténtalo de nuevo." };
  }

  if (!response.ok) {
    const body = await response.text();
    console.error(`Gemini request failed [${response.status}]: ${body.slice(0, 2000)}`);
    if (response.status === 429) {
      return {
        ok: false,
        error: "Tu clave de Google AI Studio llegó a su límite de uso. Espera un poco o revisa tu cuota en Google AI Studio.",
      };
    }
    if (response.status === 401 || response.status === 403) {
      return {
        ok: false,
        error: "Google AI Studio rechazó la clave. Revisa que siga activa en Google AI Studio.",
      };
    }
    return { ok: false, error: `Google AI Studio respondió con un error (${response.status}). Inténtalo de nuevo.` };
  }

  const json = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  };
  const candidate = json.candidates?.[0];
  const text = (candidate?.content?.parts ?? [])
    .filter((p) => !p.thought && typeof p.text === "string")
    .map((p) => p.text)
    .join("");

  if (!text) {
    console.error("Gemini returned no text", JSON.stringify(json).slice(0, 2000));
    return { ok: false, error: "Kero no devolvió respuesta. Prueba a escribirlo de otra forma." };
  }

  try {
    return { ok: true, value: JSON.parse(text) as T };
  } catch {
    console.error("Gemini returned invalid JSON", candidate?.finishReason, text.slice(0, 500));
    if (candidate?.finishReason === "MAX_TOKENS") {
      return { ok: false, error: "La web salió demasiado larga. Pide a Kero una versión más sencilla." };
    }
    return { ok: false, error: "La respuesta de Kero llegó incompleta. Inténtalo de nuevo." };
  }
}
