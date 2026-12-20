import type { HumanitusAnalysis } from "./types.js";

interface LegacyResponse {
  text: string;
  model: string;
  warnings?: string[];
}

export async function enrichWithLegacyModel(result: HumanitusAnalysis, query: string): Promise<HumanitusAnalysis> {
  const endpoint = process.env.HUMANITUS_LLM_URL;
  const token = process.env.HUMANITUS_LLM_TOKEN;
  if (!endpoint || !token) {
    return {
      ...result,
      limitations: [...result.limitations, "GPT-2 XL sidecar not configured; deterministic analysis framework returned."],
    };
  }

  try {
    const response = await fetch(new URL("/generate", endpoint), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({
        prompt: [
          "Tu es le moteur linguistique expérimental Humanitus. Réponds en français.",
          "Ne prétends pas disposer de sources vérifiées. Sépare faits, hypothèses et incertitudes.",
          "Question :",
          query,
          "Réponse :",
        ].join("\n"),
        max_new_tokens: 192,
        temperature: 0.35,
        top_p: 0.9,
      }),
      signal: AbortSignal.timeout(90_000),
    });
    if (!response.ok) throw new Error(`sidecar_http_${response.status}`);
    const generated = await response.json() as LegacyResponse;
    if (typeof generated.text !== "string" || !generated.text.trim()) throw new Error("empty_generation");
    return {
      ...result,
      // Preserve the deterministic summary; model output is explicitly unverified.
      sections: [
        ...result.sections,
        {
          title: `Brouillon expérimental (${generated.model}, non vérifié)`,
          items: [generated.text.trim()],
        },
      ],
      limitations: [...result.limitations, `Génération linguistique par ${generated.model}; sortie non vérifiée factuellement.`, ...(generated.warnings ?? [])],
    };
  } catch {
    return {
      ...result,
      limitations: [...result.limitations, "GPT-2 XL sidecar inaccessible ou en erreur; retour au cadre déterministe."],
    };
  }
}
