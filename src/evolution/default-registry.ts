import { ModelRegistry } from "./registry.js";
import { PythonSidecarProvider } from "./sidecar-provider.js";

/** Builds the registry from explicitly configured providers; no provider means an empty registry. */
export function createDefaultRegistry(): ModelRegistry {
  const registry = new ModelRegistry();
  if (process.env.HUMANITUS_LLM_URL && process.env.HUMANITUS_LLM_TOKEN) {
    registry.register(new PythonSidecarProvider());
  }
  return registry;
}
