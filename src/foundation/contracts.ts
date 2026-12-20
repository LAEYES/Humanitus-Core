export type EpistemicStatus = "verified" | "supported" | "inferred" | "hypothesis" | "unknown";

export interface EvidenceRecord {
  id: string;
  uri: string;
  title: string;
  publisher: string;
  publishedAt?: string;
  retrievedAt: string;
  contentSha256: string;
  excerpt: string;
  locator?: string;
  sourceType: "primary" | "systematic-review" | "secondary" | "dataset" | "official";
}

export interface ClaimRecord {
  id: string;
  text: string;
  status: EpistemicStatus;
  confidence: number;
  evidenceIds: string[];
  rationale?: string;
}

export interface FoundationAnalysis {
  schemaVersion: "1.0";
  requestId: string;
  createdAt: string;
  claims: ClaimRecord[];
  evidence: EvidenceRecord[];
  limitations: string[];
}

export interface ValidationIssue {
  code: string;
  path: string;
  message: string;
  severity: "error" | "warning";
}
