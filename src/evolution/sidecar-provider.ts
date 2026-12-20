import type { EngineHealth, GenerationRequest, GenerationResponse, ModelDescriptor, ModelProvider } from "./types.js";

/** Adapter for the private Python sidecar. It never downloads model weights in Node. */
export class PythonSidecarProvider implements ModelProvider {
  readonly descriptor: ModelDescriptor = {
    id: "humanitus.gpt2-xl",
    provider: "python-sidecar",
    displayName: "Humanitus Legacy GPT-2 XL",
    revision: process.env.HUMANITUS_GPT2_MODEL ?? "gpt2-xl",
    capabilities: ["generation"],
    experimental: true,
  };

  private readonly endpoint: URL;
  private readonly token: string;

  constructor(endpoint = process.env.HUMANITUS_LLM_URL, token = process.env.HUMANITUS_LLM_TOKEN) {
    if (!endpoint || !token) throw new Error("humanitus_sidecar_not_configured");
    this.endpoint = new URL(endpoint);
    this.token = token;
  }

  async health(): Promise<EngineHealth> {
    try {
      const response = await fetch(new URL("/health", this.endpoint), {
        headers: { authorization: `Bearer ${this.token}` },
        signal: AbortSignal.timeout(5_000),
      });
      if (!response.ok) return { available: false, status: "degraded", details: `sidecar_http_${response.status}` };
      const data = await response.json() as { ok?: boolean; model?: string };
      return data.ok
        ? { available: true, status: "ready", details: `configured_model=${data.model ?? "unknown"}; weights_loaded_not_verified` }
        : { available: false, status: "degraded", details: "invalid_health_response" };
    } catch {
      return { available: false, status: "unavailable", details: "sidecar_unreachable" };
    }
  }

  async generate(request: GenerationRequest): Promise<GenerationResponse> {
    const started = performance.now();
    const response = await fetch(new URL("/generate", this.endpoint), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.token}` },
      body: JSON.stringify({
        prompt: request.prompt,
        max_new_tokens: request.maxTokens ?? 192,
        temperature: request.temperature ?? 0,
        top_p: 0.9,
      }),
      signal: AbortSignal.timeout(90_000),
    });
    if (!response.ok) throw new Error(`sidecar_http_${response.status}`);
    const data = await response.json() as { text?: string; model?: string; provider?: string; warnings?: string[]; usage?: { prompt_tokens?: number; completion_tokens?: number } };
    if (typeof data.text !== "string" || !data.text.trim()) throw new Error("sidecar_empty_generation");
    return {
      text: data.text,
      modelId: this.descriptor.id,
      provider: data.provider ?? "python-sidecar",
      latencyMs: performance.now() - started,
      ...(data.usage?.prompt_tokens === undefined ? {} : { inputTokens: data.usage.prompt_tokens }),
      ...(data.usage?.completion_tokens === undefined ? {} : { outputTokens: data.usage.completion_tokens }),
      warnings: [...(data.warnings ?? []), `sidecar_model=${data.model ?? this.descriptor.revision}`],
    };
  }
}
