export type ModelCapability = "generation" | "analysis" | "embedding" | "classification";

export interface ModelDescriptor {
  id: string;
  provider: string;
  displayName: string;
  revision: string;
  capabilities: ModelCapability[];
  experimental: boolean;
}

export interface ModelProvider {
  descriptor: ModelDescriptor;
  generate(request: GenerationRequest): Promise<GenerationResponse>;
  health(): Promise<EngineHealth>;
}

export interface GenerationRequest {
  prompt: string;
  temperature?: number;
  maxTokens?: number;
  seed?: number;
}

export interface GenerationResponse {
  text: string;
  modelId: string;
  provider: string;
  latencyMs: number;
  inputTokens?: number;
  outputTokens?: number;
  warnings: string[];
}

export interface EngineHealth {
  available: boolean;
  status: "ready" | "degraded" | "unavailable" | "not_configured";
  details?: string;
}

export interface EvaluationCase {
  id: string;
  prompt: string;
  expected?: string;
  tags: string[];
}

export interface EvaluationResult {
  caseId: string;
  modelId: string;
  output: string;
  latencyMs: number;
  exactMatch?: boolean;
  warnings: string[];
}

export interface EvaluationSummary {
  runId: string;
  modelId: string;
  total: number;
  completed: number;
  failed: number;
  meanLatencyMs: number | null;
  exactMatches: number | null;
  results: EvaluationResult[];
}
