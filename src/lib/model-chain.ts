/** Ordered model lists Kero walks through silently when a model fails or runs out of quota. */
export type ModelRef = { provider: "gemini" | "groq"; model: string };

export const GEMINI_FAST = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-lite-latest", "gemini-2.5-flash-lite"];
export const GEMINI_SMART = ["gemini-3.6-flash", "gemini-3.8-flash", "gemini-3.5-flash", "gemini-flash-latest", "gemini-2.5-flash"];
export const GROQ_MODELS = ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"];

export function modelChain(kind: "fast" | "smart"): ModelRef[] {
  const gemini = kind === "fast" ? [...GEMINI_FAST, ...GEMINI_SMART] : GEMINI_SMART;
  return [
    ...gemini.map((model) => ({ provider: "gemini" as const, model })),
    ...GROQ_MODELS.map((model) => ({ provider: "groq" as const, model })),
  ];
}

/** Only a bad request caused by our own input stops the chain; quota, missing model and outages move on. */
export function shouldTryNextModel(status: number): boolean {
  return status !== 401;
}
