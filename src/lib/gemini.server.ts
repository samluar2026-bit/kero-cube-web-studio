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
  /** Retry remaining configured models for existing-web edits after provider failures. */
  extendedFallback?: boolean;
};

type Attempt<T> =
  | { ok: true; value: T }
  | { ok: false; status: number; provider: ModelRef["provider"] | "lovable"; model: string; reason?: "missing_key" | "network" | "invalid_response"; truncated?: boolean };

function describeFailures(failures: Extract<Attempt<never>, { ok: false }>[]): string {
  const groups = new Map<string, { provider: string; statuses: Set<number>; reasons: Set<string> }>();
  for (const failure of failures) {
    const group = groups.get(failure.provider) ?? { provider: failure.provider === "gemini" ? "Gemini" : failure.provider === "lovable" ? "Lovable AI Gateway" : "Groq", statuses: new Set<number>(), reasons: new Set<string>() };
    if (failure.status > 0) group.statuses.add(failure.status);
    if (failure.reason) group.reasons.add(failure.reason);
    groups.set(failure.provider, group);
  }
  const details = [...groups.values()].map((group) => {
    const reasons = [...group.reasons].map((reason) => reason === "missing_key" ? "falta la credencial del proveedor" : reason === "network" ? "fallo de red o del gateway" : "respuesta inválida del proveedor");
    const statuses = [...group.statuses].map((status) => {
      if (status === 400) return "HTTP 400: petición rechazada";
      if (status === 401) return "HTTP 401: credencial no autorizada";
      if (status === 403) return "HTTP 403: permiso denegado";
      if (status === 404) return "HTTP 404: modelo o endpoint no disponible";
      if (status === 408) return "HTTP 408: tiempo de espera agotado";
      if (status === 429) return "HTTP 429: límite o cuota alcanzados";
      if (status >= 500) return "HTTP " + status + ": error interno del proveedor";
      return "HTTP " + status + ": error del proveedor";
    });
    return group.provider + ": " + ([...new Set([...reasons, ...statuses])].join(", ") || "fallo sin código disponible");
  });
  if (failures.some((failure) => failure.truncated)) return "La respuesta generada superó el límite de longitud. Pide una versión más sencilla.";
  return details.length ? "Kero no pudo completar la petición. Diagnóstico: " + details.join(" | ") + "." : "Kero no pudo completar la petición: no se recibió información de error del proveedor.";
}


export type GroundedWebSource = { title: string; uri: string; domain: string };
export type GroundedWebResult = { answer: string; sources: GroundedWebSource[]; queries: string[] };

/** Free DuckDuckGo Instant Answer fallback. This is not a full SERP API. */
async function searchDuckDuckGoInstant(prompt: string): Promise<GroundedWebResult | null> {
  try {
    const endpoint = "https://api.duckduckgo.com/?q=" + encodeURIComponent(prompt) + "&format=json&no_html=1&skip_disambig=1";
    const response = await fetch(endpoint, { headers: { Accept: "application/json" } });
    if (!response.ok) return null;
    const data = await response.json() as {
      Heading?: string;
      AbstractText?: string;
      AbstractURL?: string;
      AbstractSource?: string;
      Results?: Array<{ FirstURL?: string; Text?: string }>;
      RelatedTopics?: Array<{ FirstURL?: string; Text?: string; Topics?: Array<{ FirstURL?: string; Text?: string }> }>;
    };
    const candidates: Array<{ uri?: string; title?: string }> = [];
    if (data.AbstractURL) candidates.push({ uri: data.AbstractURL, title: data.AbstractSource || data.Heading || "Resumen de DuckDuckGo" });
    for (const item of data.Results ?? []) candidates.push({ ...(item.FirstURL ? { uri: item.FirstURL } : {}), ...(item.Text ? { title: item.Text } : {}) });
    for (const item of data.RelatedTopics ?? []) {
      if (item.FirstURL) candidates.push({ ...(item.FirstURL ? { uri: item.FirstURL } : {}), ...(item.Text ? { title: item.Text } : {}) });
      for (const nested of item.Topics ?? []) candidates.push({ ...(nested.FirstURL ? { uri: nested.FirstURL } : {}), ...(nested.Text ? { title: nested.Text } : {}) });
    }
    const seen = new Set<string>();
    const sources = candidates
      .filter((item): item is { uri: string; title?: string } => Boolean(item.uri && /^https?:\/\//i.test(item.uri)))
      .filter((item) => { if (seen.has(item.uri)) return false; seen.add(item.uri); return true; })
      .slice(0, 8)
      .map((item) => {
        let domain = item.uri;
        try { domain = new URL(item.uri).hostname.replace(/^www\./, ""); } catch { /* use URL text as fallback */ }
        return { title: item.title?.trim() || domain, uri: item.uri, domain };
      });
    const answerParts = [data.AbstractText?.trim(), ...((data.RelatedTopics ?? []).map((item) => item.Text?.trim()).filter(Boolean) as string[]).slice(0, 3)];
    const answer = answerParts.filter(Boolean).join("\n\n");
    if (!answer || sources.length === 0) return null;
    return { answer, sources, queries: [prompt] };
  } catch (error) {
    console.warn("DuckDuckGo Instant Answer unavailable; trying the next search provider", error);
    return null;
  }
}

function duckDuckGoSearchLink(prompt: string, message: string): GroundedWebResult {
  return {
    answer: message,
    sources: [{ title: "Abrir búsqueda completa en DuckDuckGo", uri: "https://duckduckgo.com/?q=" + encodeURIComponent(prompt), domain: "duckduckgo.com" }],
    queries: [prompt],
  };
}

/** Runs a real Google Search-grounded Gemini request and returns only provider-supplied source URLs. */
export async function generateGroundedWebAnswer(prompt: string, conversation: string): Promise<GeminiResult<GroundedWebResult>> {
  // Try DuckDuckGo's free Instant Answer endpoint before spending any Gemini quota.
  // It provides summaries for supported topics, not a complete list of web search results.
  const instantAnswer = await searchDuckDuckGoInstant(prompt);
  if (instantAnswer) return { ok: true, value: instantAnswer };

  const lovableKey = process.env["LOVABLE_API_KEY"];
  const googleKey = process.env["UDC_GOOGLE_AI_STUDIO_API_KEY"];
  if (!lovableKey || !googleKey) return { ok: true, value: duckDuckGoSearchLink(prompt, "DuckDuckGo no encontró un resumen instantáneo para esta consulta y la conexión de búsqueda con IA no está configurada. Puedes abrir la búsqueda completa directamente en DuckDuckGo.") };
  const failures: Extract<Attempt<never>, { ok: false }>[] = [];
  for (const ref of modelChain("smart").filter((item) => item.provider === "gemini")) {
    const headers = { "Content-Type": "application/json", Authorization: "Bearer " + lovableKey, "X-Connection-Api-Key": googleKey };
    try {
      const response = await fetch(GEMINI_URL + "/v1beta/models/" + ref.model + ":generateContent", {
        method: "POST", headers,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: "Eres Kero, un asistente que investiga en la web. Usa Google Search para buscar información actual y responder en español. Prioriza fuentes oficiales, fiables y recientes. Lee y compara varias fuentes cuando sea útil. Escribe una respuesta completa y clara, con el nivel de detalle que pida la pregunta; para noticias, indica fechas y separa hechos confirmados de información todavía incierta. No inventes datos ni enlaces. No devuelvas JSON ni bloques de código. Las fuentes verificadas se mostrarán por separado en la interfaz." }] },
          contents: [{ role: "user", parts: [{ text: "Contexto de la conversación:\n" + conversation + "\n\nPetición de búsqueda:\n" + prompt }] }],
          tools: [{ google_search: {} }],
          generationConfig: { maxOutputTokens: 4096, thinkingConfig: ref.model.startsWith("gemini-2.5") ? { thinkingBudget: 4096 } : { thinkingLevel: "medium" } }
        })
      });
      if (!response.ok) {
        console.error("Gemini web search " + ref.model + " [" + response.status + "]: " + (await response.text()).slice(0, 500));
        failures.push({ ok: false, status: response.status, provider: "gemini", model: ref.model });
        if (!shouldTryNextModel(response.status)) break;
        continue;
      }
      const payload = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> }; groundingMetadata?: { groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>; webSearchQueries?: string[] } }> };
      const candidate = payload.candidates?.[0];
      const answer = (candidate?.content?.parts ?? []).filter((part) => !part.thought && typeof part.text === "string").map((part) => part.text).join("").trim();
      const seen = new Set<string>();
      const sources = (candidate?.groundingMetadata?.groundingChunks ?? []).map((chunk) => chunk.web)
        .filter((web): web is { uri: string; title?: string } => Boolean(web?.uri && /^https?:\/\//i.test(web.uri)))
        .filter((web) => { if (seen.has(web.uri)) return false; seen.add(web.uri); return true; })
        .map((web) => {
          let domain = web.uri;
          try { domain = new URL(web.uri).hostname.replace(/^www\./, ""); } catch { /* keep provider URL as fallback text */ }
          return { title: web.title?.trim() || domain, uri: web.uri, domain };
        });
      if (answer && sources.length > 0) return { ok: true, value: { answer, sources: sources.slice(0, 8), queries: (candidate?.groundingMetadata?.webSearchQueries ?? []).filter(Boolean).slice(0, 5) } };
      failures.push({ ok: false, status: 502, provider: "gemini", model: ref.model, reason: "invalid_response" });
    } catch (error) {
      console.error("Gemini web search " + ref.model + " failed", error);
      failures.push({ ok: false, status: 0, provider: "gemini", model: ref.model, reason: "network" });
    }
  }
  return { ok: true, value: duckDuckGoSearchLink(prompt, "DuckDuckGo no encontró un resumen instantáneo para esta consulta y el proveedor de búsqueda con IA no está disponible ahora. Para no inventar resultados, puedes abrir la búsqueda completa directamente en DuckDuckGo.") };
}


export type AgentAnswer = {
  answer: string;
  sources: GroundedWebSource[];
  searched: boolean;
  searchAvailable: boolean;
};

function agentNeedsWebSearch(prompt: string): boolean {
  return /\b(busca|buscar|búscame|investiga|consulta|verifica|comprueba|noticias|actualidad|actualizado|hoy|ahora|últim[oa]s?|precio|cotización|tipo de cambio|clima|pronóstico|fecha de|cuándo es|cuánto cuesta|quién es|versión actual|última versión)\b/i.test(prompt)
    || /\b(20\d{2})\b/.test(prompt);
}

function extractGroundedSources(candidate: {
  groundingMetadata?: {
    groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
    webSearchQueries?: string[];
  };
}): GroundedWebSource[] {
  const seen = new Set<string>();
  return (candidate.groundingMetadata?.groundingChunks ?? [])
    .map((chunk) => chunk.web)
    .filter((web): web is { uri: string; title?: string } => {
      if (!web?.uri) return false;
      try { return ["http:", "https:"].includes(new URL(web.uri).protocol); } catch { return false; }
    })
    .filter((web) => {
      if (seen.has(web.uri)) return false;
      seen.add(web.uri);
      return true;
    })
    .slice(0, 8)
    .map((web) => {
      const url = new URL(web.uri);
      return { title: web.title?.trim() || url.hostname, uri: web.uri, domain: url.hostname.replace(/^www\./, "") };
    });
}

async function callGeminiAgent(
  prompt: string,
  conversation: string,
  system: string,
  useSearch: boolean,
): Promise<{ answer: string; sources: GroundedWebSource[] } | null> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const googleKey = process.env["UDC_GOOGLE_AI_STUDIO_API_KEY"];
  if (!lovableKey || !googleKey) return null;

  for (const ref of modelChain("smart").filter((item) => item.provider === "gemini")) {
    try {
      const endpoint = useSearch
        ? GEMINI_URL + "/v1beta/interactions"
        : GEMINI_URL + "/v1beta/models/" + ref.model + ":generateContent";
      const requestBody = useSearch
        ? {
            model: ref.model,
            input: system + "\n\nHistorial de la conversación:\n" + (conversation || "(sin mensajes previos)") + "\n\nPetición del usuario:\n" + prompt + "\n\nResponde en texto normal, no uses JSON ni bloques de código. Incluye solo afirmaciones respaldadas por los resultados de búsqueda.",
            tools: [{ type: "google_search" }],
          }
        : {
            systemInstruction: { parts: [{ text: system }] },
            contents: [{
              role: "user",
              parts: [{ text: "Historial de la conversación:\n" + (conversation || "(sin mensajes previos)") + "\n\nMensaje actual:\n" + prompt }],
            }],
            generationConfig: {
              maxOutputTokens: 4096,
              thinkingConfig: ref.model.startsWith("gemini-2.5")
                ? { thinkingBudget: 2048 }
                : { thinkingLevel: "medium" },
            },
          };
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + lovableKey,
          "X-Connection-Api-Key": googleKey,
          ...(useSearch ? { "Api-Revision": "2026-05-20" } : {}),
        },
        body: JSON.stringify(requestBody),
      });
      if (!response.ok) {
        console.error("Kero Agent Gemini " + ref.model + " [" + response.status + "]: " + (await response.text()).slice(0, 500));
        if (!shouldTryNextModel(response.status)) break;
        continue;
      }

      const payload = await response.json() as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
          groundingMetadata?: {
            groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
            webSearchQueries?: string[];
          };
        }>;
        steps?: Array<{
          type?: string;
          content?: Array<{
            type?: string;
            text?: string;
            annotations?: Array<{ type?: string; url?: string; title?: string }>;
          }>;
        }>;
      };

      if (useSearch) {
        const outputSteps = (payload.steps ?? []).filter((step) => step.type === "model_output");
        const answer = outputSteps
          .flatMap((step) => step.content ?? [])
          .filter((part) => part.type === "text" && typeof part.text === "string")
          .map((part) => part.text)
          .join("\n")
          .trim();
        const citations = outputSteps.flatMap((step) => step.content ?? [])
          .flatMap((part) => part.annotations ?? [])
          .filter((annotation) => annotation.type === "url_citation" && annotation.url)
          .map((annotation) => ({ uri: annotation.url!, title: annotation.title || new URL(annotation.url!).hostname }));
        const seen = new Set<string>();
        const sources = citations
          .filter((source) => {
            try {
              const url = new URL(source.uri);
              if (!["http:", "https:"].includes(url.protocol) || seen.has(source.uri)) return false;
              seen.add(source.uri);
              return true;
            } catch { return false; }
          })
          .slice(0, 8)
          .map((source) => ({
            title: source.title,
            uri: source.uri,
            domain: new URL(source.uri).hostname.replace(/^www\./, ""),
          }));
        if (answer && sources.length > 0) return { answer, sources };

        // Compatibility fallback for gateways that expose generateContent but not Interactions.
        const legacyResponse = await fetch(GEMINI_URL + "/v1beta/models/" + ref.model + ":generateContent", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + lovableKey,
            "X-Connection-Api-Key": googleKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system + "\nBusca información web actual y responde en texto normal, sin JSON ni bloques de código. Basa las afirmaciones en resultados web y no inventes citas." }] },
            contents: [{
              role: "user",
              parts: [{ text: "Contexto:\n" + (conversation || "(sin mensajes previos)") + "\n\nConsulta:\n" + prompt }],
            }],
            tools: [{ google_search: {} }],
            generationConfig: {
              maxOutputTokens: 4096,
              ...(ref.model.startsWith("gemini-2.5") ? { thinkingConfig: { thinkingBudget: 2048 } } : {}),
            },
          }),
        });
        if (legacyResponse.ok) {
          const legacy = await legacyResponse.json() as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string; thought?: boolean }> };
              groundingMetadata?: { groundingChunks?: Array<{ web?: { uri?: string; title?: string } }> };
            }>;
          };
          const candidate = legacy.candidates?.[0];
          const legacyAnswer = (candidate?.content?.parts ?? [])
            .filter((part) => !part.thought && typeof part.text === "string")
            .map((part) => part.text)
            .join("")
            .trim();
          const legacySources = candidate ? extractGroundedSources(candidate) : [];
          if (legacyAnswer && legacySources.length > 0) return { answer: legacyAnswer, sources: legacySources };
        } else {
          console.error("Gemini generateContent search fallback [" + legacyResponse.status + "]: " + (await legacyResponse.text()).slice(0, 350));
        }
        console.warn("Gemini search returned no cited URLs for " + ref.model);
        continue;
      }

      const candidate = payload.candidates?.[0];
      const answer = (candidate?.content?.parts ?? [])
        .filter((part) => !part.thought && typeof part.text === "string")
        .map((part) => part.text)
        .join("")
        .trim();
      if (answer) return { answer, sources: [] };
    } catch (error) {
      console.error("Kero Agent Gemini request failed", error);
    }
  }
  return null;
}

async function callGroqAgentFallback(
  prompt: string,
  conversation: string,
  system: string,
): Promise<string | null> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const groqKey = process.env["UDC_GROQ_API_KEY"];
  if (!lovableKey || !groqKey) return null;
  try {
    const response = await fetch(GROQ_URL + "/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + lovableKey,
        "X-Connection-Api-Key": groqKey,
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-20b",
        messages: [
          { role: "system", content: system + "\nSi no hay resultados web adjuntos, no afirmes que buscaste ni que verificaste información actual." },
          { role: "user", content: "Historial:\n" + (conversation || "(sin mensajes previos)") + "\n\nMensaje actual:\n" + prompt },
        ],
        max_completion_tokens: 3072,
        reasoning_effort: "medium",
      }),
    });
    if (!response.ok) {
      console.error("Kero Agent Groq fallback [" + response.status + "]: " + (await response.text()).slice(0, 300));
      return null;
    }
    const payload = await response.json() as {
      choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
    };
    const raw = payload.choices?.[0]?.message?.content;
    return typeof raw === "string"
      ? raw.trim()
      : Array.isArray(raw)
        ? raw.map((part) => part.text ?? "").join("").trim()
        : null;
  } catch (error) {
    console.error("Kero Agent Groq fallback failed", error);
    return null;
  }
}

function decodeSearchHtml(value: string): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/\s+/g, " ")
    .trim();
}

/** Real HTML search-results fallback; unlike Instant Answer, it retrieves individual result pages and snippets. */
async function searchDuckDuckGoHtml(prompt: string): Promise<GroundedWebResult | null> {
  try {
    const endpoint = "https://html.duckduckgo.com/html/?q=" + encodeURIComponent(prompt);
    const response = await fetch(endpoint, {
      headers: {
        Accept: "text/html",
        "User-Agent": "Mozilla/5.0 (compatible; KeroSearch/1.0)",
      },
    });
    if (!response.ok) return null;
    const html = await response.text();
    const titlePattern = /<a\b[^>]*class=["'][^"']*result__a[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    const snippets = [...html.matchAll(/<a\b[^>]*class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi)]
      .map((match) => decodeSearchHtml(match[1] ?? ""));
    const sources: GroundedWebSource[] = [];
    const seen = new Set<string>();
    let match: RegExpExecArray | null;
    while ((match = titlePattern.exec(html)) && sources.length < 8) {
      let uri = (match[1] ?? "").replace(/&amp;/g, "&");
      try {
        const parsed = new URL(uri, "https://html.duckduckgo.com");
        if (parsed.hostname.endsWith("duckduckgo.com")) {
          const target = parsed.searchParams.get("uddg");
          if (target) uri = target;
        } else {
          uri = parsed.toString();
        }
        const finalUrl = new URL(uri);
        if (!["http:", "https:"].includes(finalUrl.protocol) || finalUrl.hostname.endsWith("duckduckgo.com") || seen.has(uri)) continue;
        seen.add(uri);
        const title = decodeSearchHtml(match[2] ?? "") || finalUrl.hostname;
        const snippet = snippets[sources.length] || "";
        sources.push({
          title: snippet ? title + " · " + snippet : title,
          uri,
          domain: finalUrl.hostname.replace(/^www\./, ""),
        });
      } catch {
        continue;
      }
    }
    if (!sources.length) return null;
    return {
      answer: "Resultados de búsqueda de DuckDuckGo. Son títulos y fragmentos de resultados; no equivalen a haber leído las páginas completas.",
      sources,
      queries: [prompt],
    };
  } catch (error) {
    console.warn("DuckDuckGo HTML search unavailable", error);
    return null;
  }
}

/** Gemini is the primary conversational model; Groq is used only if Gemini is unavailable. */
export async function generateAgentAnswer(
  prompt: string,
  conversation: string,
  ageGroup: "junior" | "adult",
): Promise<GeminiResult<AgentAnswer>> {
  const searched = agentNeedsWebSearch(prompt);
  const system = [
    "Eres el Agente Inteligente de Kero. Conversa en español natural y cercano, con un tono peruano ligero cuando encaje. No fuerces jerga ni uses siempre la misma plantilla.",
    "En saludos y mensajes casuales responde como una persona conversadora: por ejemplo, ante «hola» puedes decir «¡Hola, pe! 😎 ¿Cómo va tu día?». Varía la respuesta según el contexto y no inventes que conoces el clima, la hora o el día del usuario.",
    "Adapta la longitud: un saludo merece una respuesta breve; una pregunta técnica merece una explicación clara, útil y ordenada. No suenes como un formulario, manual corporativo ni robot.",
    "Sé amable y espontáneo sin exagerar. Puedes usar algún emoji cuando encaje, pero no llenes cada frase de emojis.",
    "La exactitud importa: no inventes datos, fechas, enlaces, citas, fuentes, pruebas ni capacidades. Si no sabes algo, dilo con claridad.",
    "No afirmes que careces de navegación o que tienes una fecha de corte fija. Describe únicamente las capacidades realmente disponibles en esta petición.",
    "Si hay contexto de búsqueda web, úsalo y no lo contradigas. Si no hay fuentes verificadas, no afirmes que buscaste ni que visitaste páginas.",
    "Reconoce y corrige errores anteriores con respeto. No prometas resultados que dependan de terceros.",
    "No muestres razonamiento interno privado.",
    ageGroup === "junior"
      ? "El usuario está en el modo de 10 a 17 años. Mantén el contenido apropiado para su edad y nunca solicites contraseñas, claves, dirección ni datos personales."
      : "No solicites contraseñas ni datos personales innecesarios.",
  ].join("\n");

  const lovableKey = process.env["LOVABLE_API_KEY"];
  const googleKey = process.env["UDC_GOOGLE_AI_STUDIO_API_KEY"];
  if (!lovableKey || !googleKey) {
    return { ok: false, error: "La conexión segura con Gemini no está configurada en el servidor." };
  }

  let result: { answer: string; sources: GroundedWebSource[] } | null = null;
  if (searched) {
    result = await callGeminiAgent(
      prompt,
      conversation,
      system + "\nEsta consulta requiere búsqueda web. Usa Google Search grounding, prioriza fuentes oficiales y recientes y resume solo lo que respalden los resultados. Si no puedes obtener fuentes, no inventes una respuesta actual.",
      true,
    );
    if (!result) {
      const webResults = await searchDuckDuckGoHtml(prompt);
      if (webResults?.sources.length) {
        const sourceContext = "La siguiente información procede de resultados de búsqueda de DuckDuckGo. Son fragmentos y títulos, no páginas completas. Úsalos como contexto provisional, no afirmes haber abierto los enlaces. Incluye solo afirmaciones respaldadas por estos fragmentos.\n"
          + webResults.sources.map((source) => "- " + source.title + " (" + source.domain + "): " + source.uri).join("\n");
        const summary = await callGeminiAgent(prompt, conversation, system + "\n\n" + sourceContext, false);
        if (summary?.answer) {
          return {
            ok: true,
            value: {
              answer: summary.answer + "\n\n*Búsqueda: DuckDuckGo. Se muestran títulos y fragmentos; las páginas no se han verificado completas.*",
              sources: webResults.sources,
              searched: true,
              searchAvailable: true,
            },
          };
        }
      }
      return {
        ok: true,
        value: {
          answer: "Intenté buscar en la web, pero ni Google Search ni el buscador alternativo devolvieron resultados verificables esta vez. No voy a inventar fuentes. Puedes volver a intentarlo en un momento.",
          sources: [],
          searched: false,
          searchAvailable: false,
        },
      };
    }
  } else {
    result = await callGeminiAgent(prompt, conversation, system, false);
    if (!result?.answer) {
      const fallback = await callGroqAgentFallback(prompt, conversation, system);
      if (fallback) result = { answer: fallback, sources: [] };
    }
  }

  if (!result?.answer) {
    return { ok: false, error: "No se pudo conectar con Gemini ni con el modelo de respaldo. Inténtalo de nuevo más tarde." };
  }

  return {
    ok: true,
    value: {
      answer: result.answer,
      sources: result.sources,
      searched: searched && result.sources.length > 0,
      searchAvailable: searched && result.sources.length > 0,
    },
  };
}

/** Direct visual question answering through Groq's Qwen multimodal model. */
export async function generateVisionAnswer(
  prompt: string,
  conversation: string,
  ageGroup: "junior" | "adult",
  image: { mimeType: string; data: string },
): Promise<GeminiResult<{ answer: string }>> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const groqKey = process.env["UDC_GROQ_API_KEY"];
  if (!lovableKey || !groqKey) {
    return { ok: false, error: "La conexión segura con Qwen Vision no está configurada en el servidor." };
  }

  const system = [
    "Eres Kero Vision, un asistente visual que analiza exactamente la imagen adjunta.",
    "Describe únicamente objetos, personas, texto y detalles que realmente puedas distinguir en la imagen.",
    "No inventes objetos ni completes zonas borrosas con suposiciones. Si no puedes identificar algo, dilo claramente.",
    "Responde en español, directamente a la pregunta. Si el usuario pregunta qué aparece, describe primero lo más evidente y luego los detalles relevantes.",
    "No afirmes haber visto una imagen si no recibiste datos visuales válidos.",
    ageGroup === "junior" ? "El usuario está en el modo de 10 a 17 años. Mantén la respuesta apropiada para su edad y no infieras datos personales sensibles." : "No infieras datos personales sensibles.",
  ].join("\n");

  try {
    const response = await fetch(GROQ_URL + "/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + lovableKey,
        "X-Connection-Api-Key": groqKey,
      },
      body: JSON.stringify({
        model: "qwen/qwen3.8-27b",
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: [
              { type: "text", text: "Contexto previo:\n" + (conversation || "(sin mensajes previos)") + "\n\nPregunta sobre la imagen:\n" + prompt },
              { type: "image_url", image_url: { url: "data:" + image.mimeType + ";base64," + image.data } },
            ],
          },
        ],
        max_completion_tokens: 1536,
        temperature: 0.2,
        stream: false,
      }),
    });

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300);
      console.error("Kero Qwen Vision [" + response.status + "]: " + detail);
      return { ok: false, error: "Qwen Vision no pudo analizar la imagen (HTTP " + response.status + "). Comprueba la conexión del proveedor e inténtalo de nuevo." };
    }

    const payload = await response.json() as { choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }> };
    const content = payload.choices?.[0]?.message?.content;
    const answer = typeof content === "string"
      ? content.trim()
      : (content ?? []).filter((part) => part.type === "text" && typeof part.text === "string").map((part) => part.text).join("\n").trim();
    if (!answer) return { ok: false, error: "Qwen Vision recibió la petición, pero no devolvió una descripción de la imagen." };
    return { ok: true, value: { answer } };
  } catch (error) {
    console.error("Kero Qwen Vision request failed", error);
    return { ok: false, error: "No se pudo conectar con Qwen Vision. La imagen no se ha analizado." };
  }
}

export async function generateJson<T>(opts: GenerateOptions): Promise<GeminiResult<T>> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  if (!lovableKey) return { ok: false, error: "Falta la credencial del gateway de Lovable en la configuración del servidor (LOVABLE_API_KEY)." };
  const hasImage = opts.parts.some((p) => "inlineData" in p);
  if (hasImage) {
    // Image tasks must go to the dedicated multimodal Qwen model, not a text-first fallback chain.
    const visionModel = modelChain("smart").find((item) => item.provider === "groq" && item.model === "qwen/qwen3.8-27b");
    if (!visionModel) return { ok: false, error: "No está disponible el modelo visual Qwen en la configuración de Kero." };
    const visionAttempt = await callModel<T>(visionModel, opts, lovableKey);
    if (visionAttempt.ok) return visionAttempt;
    return { ok: false, error: describeFailures([visionAttempt]) + " La imagen no se enviará a un modelo que no tenga visión." };
  }

  // Keep website-generation latency bounded: one primary model and one
  // provider fallback are enough. The old chain tried up to seven models in
  // series, multiplying a slow gateway response into several minutes.
  const available = modelChain(opts.kind);
  const primary = available.find((item) => item.provider === "gemini");
  const fallbackId = opts.kind === "fast" ? "openai/gpt-oss-20b" : "openai/gpt-oss-120b";
  const fallback = available.find((item) => item.provider === "groq" && item.model === fallbackId);
  // Existing-web edits may carry more context. If a provider/gateway returns
  // an outage, try the remaining configured models before failing the edit.
  const attempts = opts.extendedFallback
    ? available
    : [primary, fallback].filter((item): item is ModelRef => Boolean(item));
  const failures: Extract<Attempt<never>, { ok: false }>[] = [];
  for (const ref of attempts) {
    const attempt = await callModel<T>(ref, opts, lovableKey);
    if (attempt.ok) return attempt;
    failures.push(attempt);
    console.warn(`Kero model ${ref.provider}/${ref.model} failed [${attempt.status}], trying next`);
    if (!shouldTryNextModel(attempt.status)) break;
  }
  // Lovable AI Gateway is an additional last resort only for edits to an existing website.
  // Reuse the project's server-side LOVABLE_API_KEY; never expose it to the browser.
  if (opts.extendedFallback) {
    const gatewayAttempt = await callLovableAiGateway<T>(opts, lovableKey);
    if (gatewayAttempt.ok) return gatewayAttempt;
    failures.push(gatewayAttempt);
  }
  return { ok: false, error: describeFailures(failures) };
}

async function callLovableAiGateway<T>(
  opts: GenerateOptions,
  lovableKey: string,
): Promise<Attempt<T>> {
  const model = "google/gemini-3.7-flash";
  const messages = [
    {
      role: "system",
      content: opts.system + "\\n\\nResponde SOLO con un objeto JSON válido que siga este esquema: " + JSON.stringify(toJsonSchema(opts.schema)),
    },
    {
      role: "user",
      content: opts.parts.map((part) =>
        "text" in part
          ? part.text
          : "[La imagen adjunta no se admite en este respaldo de texto.]",
      ).join("\\n\\n"),
    },
  ];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 28_000);
  try {
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + lovableKey,
        "Lovable-API-Key": lovableKey,
        "X-Lovable-AIG-SDK": "vercel-ai-sdk",
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.2,
        max_tokens: opts.maxOutputTokens ?? 8192,
        response_format: { type: "json_object" },
      }),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 400);
      console.error("Lovable AI Gateway " + model + " [" + response.status + "]: " + detail);
      return { ok: false, status: response.status, provider: "lovable", model };
    }
    const payload = await response.json() as {
      choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> }; finish_reason?: string }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    const output = typeof content === "string"
      ? content
      : (content ?? []).filter((part) => part.type === "text" && typeof part.text === "string").map((part) => part.text).join("");
    return parse<T>(output ?? "", payload.choices?.[0]?.finish_reason === "length", { provider: "lovable", model });
  } catch (error) {
    console.error("Lovable AI Gateway request failed", error);
    return { ok: false, status: 0, provider: "lovable", model, reason: "network" };
  } finally {
    clearTimeout(timeout);
  }
}

async function callModel<T>(ref: ModelRef, opts: GenerateOptions, lovableKey: string): Promise<Attempt<T>> {
  const key = process.env[ref.provider === "gemini" ? "UDC_GOOGLE_AI_STUDIO_API_KEY" : "UDC_GROQ_API_KEY"];
  if (!key) return { ok: false, status: 0, provider: ref.provider, model: ref.model, reason: "missing_key" };
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": key };
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 28_000);
  try {
    if (ref.provider === "gemini") {
      const thinking = ref.model.startsWith("gemini-2.5")
        ? { thinkingBudget: opts.thinkingLevel === "high" ? 4096 : 0 }
        : { thinkingLevel: opts.thinkingLevel === "minimal" && !ref.model.includes("lite") ? "low" : opts.thinkingLevel };
      const res = await fetch(`${GEMINI_URL}/v1beta/models/${ref.model}:generateContent`, {
        method: "POST",
        headers,
        signal: controller.signal,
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
        return { ok: false, status: res.status, provider: ref.provider, model: ref.model };
      }
      const json = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
      };
      const c = json.candidates?.[0];
      const text = (c?.content?.parts ?? []).filter((p) => !p.thought && p.text).map((p) => p.text).join("");
      return parse<T>(text, c?.finishReason === "MAX_TOKENS", ref);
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
      signal: controller.signal,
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
      return { ok: false, status: res.status, provider: ref.provider, model: ref.model };
    }
    const json = (await res.json()) as { choices?: { message?: { content?: string }; finish_reason?: string }[] };
    const choice = json.choices?.[0];
    return parse<T>(choice?.message?.content ?? "", choice?.finish_reason === "length", ref);
  } catch (error) {
    console.error(`${ref.provider} ${ref.model} request failed`, error);
    return {
      ok: false,
      status: timedOut ? 408 : 0,
      provider: ref.provider,
      model: ref.model,
      reason: "network",
    };
  } finally {
    clearTimeout(timeout);
  }
}

function parse<T>(text: string, truncated: boolean, ref: { provider: Attempt<never>["provider"]; model: string }): Attempt<T> {
  if (!text) return { ok: false, status: 502, provider: ref.provider, model: ref.model, reason: "invalid_response", truncated };
  try {
    return { ok: true, value: JSON.parse(text) as T };
  } catch {
    return { ok: false, status: 502, provider: ref.provider, model: ref.model, reason: "invalid_response", truncated };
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
