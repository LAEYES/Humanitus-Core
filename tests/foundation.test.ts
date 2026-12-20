import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAnalysis } from "../src/foundation/pipeline.js";
import type { ClaimRecord, EvidenceRecord } from "../src/foundation/contracts.js";

const evidence: EvidenceRecord = {
  id: "ev-1",
  uri: "https://example.org/report",
  title: "Technical report",
  publisher: "Example Institute",
  retrievedAt: "2026-12-20T12:00:00.000Z",
  contentSha256: "a".repeat(64),
  excerpt: "A reproducible excerpt.",
  sourceType: "primary",
};

const claim: ClaimRecord = {
  id: "cl-1",
  text: "The report states a measured result.",
  status: "verified",
  confidence: 0.9,
  evidenceIds: ["ev-1"],
};

test("quality gate accepts structurally valid sourced claims", () => {
  const report = evaluateAnalysis([claim], [evidence]);
  assert.equal(report.accepted, true);
  assert.equal(report.verifiedClaims, 1);
  assert.equal(report.evidenceCount, 1);
});

test("quality gate rejects verified claims without evidence", () => {
  const report = evaluateAnalysis([{ ...claim, evidenceIds: [] }], []);
  assert.equal(report.accepted, false);
  assert.ok(report.issues.some((issue) => issue.code === "claim.verified_without_evidence"));
});

test("quality gate rejects dangling evidence references", () => {
  const report = evaluateAnalysis([{ ...claim, evidenceIds: ["missing"] }], [evidence]);
  assert.equal(report.accepted, false);
  assert.ok(report.issues.some((issue) => issue.code === "claim.evidence.missing"));
});

test("quality gate rejects malformed evidence fingerprints and confidence", () => {
  const report = evaluateAnalysis([{ ...claim, confidence: 1.1 }], [{ ...evidence, contentSha256: "bad" }]);
  assert.equal(report.accepted, false);
  assert.ok(report.issues.some((issue) => issue.code === "evidence.hash.invalid"));
  assert.ok(report.issues.some((issue) => issue.code === "claim.confidence.invalid"));
});
