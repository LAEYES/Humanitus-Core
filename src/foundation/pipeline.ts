import type { ClaimRecord, EvidenceRecord, ValidationIssue } from "./contracts.js";
import { validateAnalysis } from "./quality-gate.js";

export interface QualityReport {
  accepted: boolean;
  issues: ValidationIssue[];
  verifiedClaims: number;
  sourcedClaims: number;
  totalClaims: number;
  evidenceCount: number;
}

/** Deterministic gate: it validates provenance and claim references; it does not judge truth. */
export function evaluateAnalysis(claims: ClaimRecord[], evidence: EvidenceRecord[]): QualityReport {
  const issues = validateAnalysis(claims, evidence);
  const errors = issues.filter((issue) => issue.severity === "error");
  return {
    accepted: errors.length === 0,
    issues,
    verifiedClaims: claims.filter((claim) => claim.status === "verified").length,
    sourcedClaims: claims.filter((claim) => claim.evidenceIds.length > 0).length,
    totalClaims: claims.length,
    evidenceCount: evidence.length,
  };
}
