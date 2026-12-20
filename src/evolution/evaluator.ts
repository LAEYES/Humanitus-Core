import { randomUUID } from "node:crypto";
import type { EvaluationCase, EvaluationResult, EvaluationSummary, ModelProvider } from "./types.js";

/**
 * Runs a reproducible case set against one explicitly registered provider.
 * Exact-match is reported only when an expected string is supplied; it is not a
 * general measure of answer quality, truthfulness, or safety.
 */
export async function evaluateProvider(
  provider: ModelProvider,
  cases: EvaluationCase[],
): Promise<EvaluationSummary> {
  const results: EvaluationResult[] = [];
  let failed = 0;

  for (const testCase of cases) {
    const started = performance.now();
    try {
      const response = await provider.generate({ prompt: testCase.prompt, temperature: 0 });
      results.push({
        caseId: testCase.id,
        modelId: provider.descriptor.id,
        output: response.text,
        latencyMs: response.latencyMs || performance.now() - started,
        ...(testCase.expected === undefined ? {} : { exactMatch: response.text.trim() === testCase.expected.trim() }),
        warnings: [...response.warnings],
      });
    } catch (error) {
      failed++;
      results.push({
        caseId: testCase.id,
        modelId: provider.descriptor.id,
        output: "",
        latencyMs: performance.now() - started,
        warnings: [error instanceof Error ? error.message : "provider_error"],
      });
    }
  }

  const completed = results.length - failed;
  const latencies = results.filter((item) => item.output.length > 0).map((item) => item.latencyMs);
  const exact = results.filter((item) => item.exactMatch !== undefined);
  return {
    runId: randomUUID(),
    modelId: provider.descriptor.id,
    total: cases.length,
    completed,
    failed,
    meanLatencyMs: latencies.length ? latencies.reduce((sum, value) => sum + value, 0) / latencies.length : null,
    exactMatches: exact.length ? exact.filter((item) => item.exactMatch).length : null,
    results,
  };
}
