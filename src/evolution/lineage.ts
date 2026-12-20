import { createHash, randomUUID } from "node:crypto";

export interface RunLineage {
  runId: string;
  parentRunId?: string;
  modelId: string;
  modelRevision: string;
  promptTemplateVersion: string;
  datasetHash: string;
  runtime: string;
  outputHash: string;
  createdAt: string;
}

export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function createRunLineage(input: Omit<RunLineage, "runId" | "createdAt" | "outputHash"> & { output: string }): RunLineage {
  const { output, ...metadata } = input;
  return {
    ...metadata,
    runId: randomUUID(),
    outputHash: sha256(output),
    createdAt: new Date().toISOString(),
  };
}
