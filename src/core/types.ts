export const HUMANITUS_DOMAINS = [
  "general",
  "health",
  "science",
  "industry",
  "economy",
] as const;

export type HumanitusDomain = (typeof HUMANITUS_DOMAINS)[number];

export type ConfidenceLevel =
  | "C1_ESTABLISHED"
  | "C2_FORMALLY_VERIFIED"
  | "C3_ANNOUNCED"
  | "C4_CONTESTED"
  | "C5_UNVERIFIED";

export interface HumanitusRequest {
  query: string;
  locale: string;
  requestedDomain?: HumanitusDomain;
}

export interface DomainScore {
  domain: HumanitusDomain;
  score: number;
  signals: string[];
}

export interface RouteDecision {
  primaryDomain: HumanitusDomain;
  modules: HumanitusDomain[];
  scores: DomainScore[];
  routingReason: string;
}

export interface AnalysisSection {
  title: string;
  items: string[];
}

export interface HumanitusAnalysis {
  requestId: string;
  selectedModule: HumanitusDomain;
  domains: HumanitusDomain[];
  summary: string;
  sections: AnalysisSection[];
  evidenceStatus: string;
  confidence: ConfidenceLevel;
  safetyNotice: string | null;
  limitations: string[];
}
