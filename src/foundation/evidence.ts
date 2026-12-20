import type { EvidenceRecord, ValidationIssue } from "./contracts.js";

const SHA256_PATTERN = /^[a-f0-9]{64}$/i;

function isIsoDate(value: string): boolean {
  return Number.isFinite(Date.parse(value)) && /^\d{4}-\d{2}-\d{2}T/.test(value);
}

export function validateEvidence(records: EvidenceRecord[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const ids = new Set<string>();

  records.forEach((record, index) => {
    const path = `evidence[${index}]`;
    if (!record.id.trim()) issues.push({ code: "evidence.id.empty", path: `${path}.id`, message: "Evidence id must not be empty.", severity: "error" });
    if (ids.has(record.id)) issues.push({ code: "evidence.id.duplicate", path: `${path}.id`, message: "Evidence ids must be unique.", severity: "error" });
    ids.add(record.id);
    try {
      const uri = new URL(record.uri);
      if (uri.protocol !== "https:" && uri.protocol !== "http:") throw new Error("unsupported_protocol");
    } catch {
      issues.push({ code: "evidence.uri.invalid", path: `${path}.uri`, message: "Evidence URI must be a valid HTTP(S) URL.", severity: "error" });
    }
    if (!record.title.trim()) issues.push({ code: "evidence.title.empty", path: `${path}.title`, message: "Evidence title is required.", severity: "error" });
    if (!record.publisher.trim()) issues.push({ code: "evidence.publisher.empty", path: `${path}.publisher`, message: "Evidence publisher is required.", severity: "error" });
    if (!isIsoDate(record.retrievedAt)) issues.push({ code: "evidence.retrieved_at.invalid", path: `${path}.retrievedAt`, message: "retrievedAt must be an ISO-8601 timestamp.", severity: "error" });
    if (record.publishedAt && !isIsoDate(record.publishedAt)) issues.push({ code: "evidence.published_at.invalid", path: `${path}.publishedAt`, message: "publishedAt must be an ISO-8601 timestamp.", severity: "error" });
    if (!SHA256_PATTERN.test(record.contentSha256)) issues.push({ code: "evidence.hash.invalid", path: `${path}.contentSha256`, message: "contentSha256 must be a 64-character SHA-256 hex digest.", severity: "error" });
    if (!record.excerpt.trim()) issues.push({ code: "evidence.excerpt.empty", path: `${path}.excerpt`, message: "Evidence excerpt is required.", severity: "error" });
  });

  return issues;
}
