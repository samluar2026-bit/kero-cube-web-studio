// Server-only: calls Gemini, then Groq, through the connector gateway. Quota and outages
// silently move to the next available model; the user only sees an error if every model fails.
import { modelChain, shouldTryNextModel, type ModelRef } from "./model-chain";

const GEMINI_URL = "https://connector-gateway.lovable.dev/udc_google_ai_studio";
const GROQ_URL = "https://connector-gateway.lovable.dev/udc_groq";

export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };
export type GeminiResult<T> = { ok: true; value: T } | { ok: false; error: string };

type GenerateOptions = {
  kind: "fast" | "smart";
  system: string;
  parts: GeminiPart[];
  schema: Record<string, unknown>;
  thinkingLevel: "minimal" | "low" | "medium" | "high";
  maxOutputTokens?: number;
};

type Attempt<T> = { ok: true; value: T } | { ok: false; status: number; truncated?: boolean };

const GENERIC = "Kero no pudo terminar ahora mismo. Inténtalo de nuevo en un momento.";

export async function generateJson<T>(opts: GenerateOptions): Promise<GeminiResult<T>> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  if (!lovableKey) return { ok: false, error: "Kero no está conectado todavía." };
  const hasImage = opts.parts.some((p) => "inlineData" in p);
  let truncated = false;

  for (const ref of modelChain(opts.kind)) {
    if (ref.provider === "groq" && hasImage && ref.model !== "qwen/qwen3.8-27b") continue;
    const attempt = await callModel<T>(ref, opts, lovableKey);
    if (attempt.ok) return attempt;
    if (attempt.truncated) truncated = true;
    console.warn(`Kero model ${ref.provider}/${ref.model} failed [${attempt.status}], trying next`);
    if (!shouldTryNextModel(attempt.status)) break;
  }
  return { ok: false, error: truncated ? "La web salió demasiado larga. Pide a Kero una versión más sencilla." : GENERIC };
}

async function callModel<T>(ref: ModelRef, opts: GenerateOptions, lovableKey: string): Promise<Attempt<T>> {
  const key = process.env[ref.provider === "gemini" ? "UDC_GOOGLE_AI_STUDIO_API_KEY" : "UDC_GROQ_API_KEY"];
  if (!key) return { ok: false, status: 0 };
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": key };
  try {
    if (ref.provider === "gemini") {
      const thinking = ref.model.startsWith("gemini-2.5")
        ? { thinkingBudget: opts.thinkingLevel === "high" ? 4096 : 0 }
        : { thinkingLevel: opts.thinkingLevel === "minimal" && !ref.model.includes("lite") ? "low" : opts.thinkingLevel };
      const res = await fetch(`${GEMINI_URL}/v1beta/models/${ref.model}:generateContent`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: opts.system }] },
          contents: [{ role: "user", parts: opts.parts }],
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: opts.schema,
            maxOutputTokens: opts.maxOutputTokens ?? 8192,
            thinkingConfig: thinking,
          },
        }),
      });
      if (!res.ok) {
        console.error(`Gemini ${ref.model} [${res.status}]: ${(await res.text()).slice(0, 500)}`);
        return { ok: false, status: res.status };
      }
      const json = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
      };
      const c = json.candidates?.[0];
      const text = (c?.content?.parts ?? []).filter((p) => !p.thought && p.text).map((p) => p.text).join("");
      return parse<T>(text, c?.finishReason === "MAX_TOKENS");
    }

    const userContent = opts.parts.map((p) =>
      "text" in p
        ? { type: "text", text: p.text }
        : { type: "image_url", image_url: { url: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}` } },
    );
    const structured = ref.model.startsWith("openai/");
    const res = await fetch(`${GROQ_URL}/openai/v1/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: ref.model,
        messages: [
          { role: "system", content: `${opts.system}\n\nResponde SOLO con un objeto JSON que siga este esquema: ${JSON.stringify(toJsonSchema(opts.schema))}` },
          { role: "user", content: userContent },
        ],
        max_completion_tokens: Math.min(opts.maxOutputTokens ?? 8192, ref.model.startsWith("qwen") ? 16384 : 65536),
        response_format: structured
          ? { type: "json_schema", json_schema: { name: "kero", schema: toJsonSchema(opts.schema) } }
          : { type: "json_object" },
        ...(ref.model.startsWith("openai/") ? { reasoning_effort: opts.thinkingLevel === "high" ? "medium" : "low" } : {}),
      }),
    });
    if (!res.ok) {
      console.error(`Groq ${ref.model} [${res.status}]: ${(await res.text()).slice(0, 500)}`);
      return { ok: false, status: res.status };
    }
    const json = (await res.json()) as { choices?: { message?: { content?: string }; finish_reason?: string }[] };
    const choice = json.choices?.[0];
    return parse<T>(choice?.message?.content ?? "", choice?.finish_reason === "length");
  } catch (error) {
    console.error(`${ref.provider} ${ref.model} request failed`, error);
    return { ok: false, status: 503 };
  }
}

function parse<T>(text: string, truncated: boolean): Attempt<T> {
  if (!text) return { ok: false, status: 502, truncated };
  try {
    return { ok: true, value: JSON.parse(text) as T };
  } catch {
    return { ok: false, status: 502, truncated };
  }
}

/** Gemini's OBJECT/STRING schema → standard JSON Schema for Groq. */
function toJsonSchema(s: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(s)) {
    if (k === "type" && typeof v === "string") out[k] = v.toLowerCase();
    else if (k === "properties" && v && typeof v === "object")
      out[k] = Object.fromEntries(Object.entries(v).map(([pk, pv]) => [pk, toJsonSchema(pv as Record<string, unknown>)]));
    else if (k === "items" && v && typeof v === "object") out[k] = toJsonSchema(v as Record<string, unknown>);
    else out[k] = v;
  }
  return out;
}
