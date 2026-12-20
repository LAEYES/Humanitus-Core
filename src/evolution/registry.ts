import type { ModelDescriptor, ModelProvider } from "./types.js";

/** In-memory provider registry. Registration is explicit; no model is downloaded or started here. */
export class ModelRegistry {
  private readonly providers = new Map<string, ModelProvider>();

  register(provider: ModelProvider): void {
    const id = provider.descriptor.id.trim();
    if (!id) throw new Error("model_id_required");
    if (this.providers.has(id)) throw new Error(`model_already_registered:${id}`);
    this.providers.set(id, provider);
  }

  get(modelId: string): ModelProvider | undefined {
    return this.providers.get(modelId);
  }

  list(): ModelDescriptor[] {
    return [...this.providers.values()].map(({ descriptor }) => ({
      ...descriptor,
      capabilities: [...descriptor.capabilities],
    }));
  }

  async health(modelId: string) {
    const provider = this.get(modelId);
    if (!provider) return { available: false, status: "not_configured" as const };
    return provider.health();
  }
}
