import test from "node:test";
import assert from "node:assert/strict";
import { ModelRegistry } from "../src/evolution/registry.js";
import { createRunLineage, sha256 } from "../src/evolution/lineage.js";
import type { ModelProvider } from "../src/evolution/types.js";

const provider: ModelProvider = {
  descriptor: { id: "fixture.echo", provider: "test", displayName: "Echo fixture", revision: "1", capabilities: ["generation"], experimental: true },
  async generate(request) { return { text: request.prompt, modelId: "fixture.echo", provider: "test", latencyMs: 1, warnings: [] }; },
  async health() { return { available: true, status: "ready" }; },
};

test("registry registers, lists and resolves explicit providers", async () => {
  const registry = new ModelRegistry();
  registry.register(provider);
  assert.equal(registry.get("fixture.echo"), provider);
  assert.equal(registry.list()[0]?.id, "fixture.echo");
  assert.equal((await registry.health("fixture.echo")).status, "ready");
});

test("registry rejects duplicate model identifiers", () => {
  const registry = new ModelRegistry();
  registry.register(provider);
  assert.throws(() => registry.register(provider), /model_already_registered/);
});

test("lineage hashes outputs deterministically", () => {
  assert.equal(sha256("Humanitus"), sha256("Humanitus"));
  const record = createRunLineage({
    modelId: "fixture.echo", modelRevision: "1", promptTemplateVersion: "v1",
    datasetHash: sha256("dataset"), runtime: "node-test", output: "result",
  });
  assert.equal(record.outputHash, sha256("result"));
  assert.equal(record.modelId, "fixture.echo");
});
