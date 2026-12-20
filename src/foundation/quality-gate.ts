import type { ClaimRecord, EvidenceRecord, ValidationIssue } from "./contracts.js";
import { validateEvidence } from "./evidence.js";

export function validateClaims(claims: ClaimRecord[], evidence: EvidenceRecord[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const evidenceIds = new Set(evidence.map((item) => item.id));
  const claimIds = new Set<string>();

  claims.forEach((claim, index) => {
    const path = `claims[${index}]`;
    if (!claim.id.trim()) issues.push({ code: "claim.id.empty", path: `${path}.id`, message: "Claim id must not be empty.", severity: "error" });
    if (claimIds.has(claim.id)) issues.push({ code: "claim.id.duplicate", path: `${path}.id`, message: "Claim ids must be unique.", severity: "error" });
    claimIds.add(claim.id);
    if (!claim.text.trim()) issues.push({ code: "claim.text.empty", path: `${path}.text`, message: "Claim text is required.", severity: "error" });
    if (!Number.isFinite(claim.confidence) || claim.confidence < 0 || claim.confidence > 1) {
      issues.push({ code: "claim.confidence.invalid", path: `${path}.confidence`, message: "Confidence must be a finite number in [0, 1].", severity: "error" });
    }
    if (claim.status === "verified" && claim.evidenceIds.length === 0) {
      issues.push({ code: "claim.verified_without_evidence", path: `${path}.evidenceIds`, message: "A verified claim must reference at least one evidence record.", severity: "error" });
    }
    claim.evidenceIds.forEach((id) => {
      if (!evidenceIds.has(id)) issues.push({ code: "claim.evidence.missing", path: `${path}.evidenceIds`, message: `Unknown evidence id: ${id}`, severity: "error" });
    });
  });

  return issues;
}

export function validateAnalysis(claims: ClaimRecord[], evidence: EvidenceRecord[]): ValidationIssue[] {
  return [...validateEvidence(evidence), ...validateClaims(claims, evidence)];
}
