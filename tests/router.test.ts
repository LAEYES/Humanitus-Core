import test from "node:test";
import assert from "node:assert/strict";
import { routeRequest } from "../src/core/router.js";
import { analyzeRequest } from "../src/core/analyzer.js";

test("routes a French public-health question to health", () => {
  const result = routeRequest({
    query: "Analyser la pandémie et l'accès aux soins",
    locale: "fr-FR",
  });
  assert.equal(result.primaryDomain, "health");
  assert.ok(result.modules.includes("general"));
});

test("respects an explicit requested domain", () => {
  const result = routeRequest({
    query: "Analyse des coûts d'un programme de vaccination",
    locale: "fr-FR",
    requestedDomain: "economy",
  });
  assert.equal(result.primaryDomain, "economy");
});

test("falls back to general for an unclassified query", () => {
  const result = routeRequest({
    query: "Organiser une réflexion sur un sujet nouveau",
    locale: "fr-FR",
  });
  assert.equal(result.primaryDomain, "general");
});

test("health analysis does not claim that external evidence was retrieved", () => {
  const result = analyzeRequest({
    query: "Analyser la résistance aux antimicrobiens dans le monde",
    locale: "fr-FR",
  });
  assert.equal(result.selectedModule, "health");
  assert.equal(result.confidence, "C5_UNVERIFIED");
  assert.match(result.evidenceStatus, /Aucune source externe/);
});

test("personal medical questions receive a safety notice", () => {
  const result = analyzeRequest({
    query: "Dois-je prendre ce médicament pour mes symptômes ?",
    locale: "fr-FR",
  });
  assert.equal(result.selectedModule, "health");
  assert.match(result.safetyNotice ?? "", /professionnel de santé/);
});


test("does not route on word fragments (besoin ≠ soin)", () => {
  const result = routeRequest({
    query: "J'ai besoin d'un plan pour mon association",
    locale: "fr-FR",
  });
  assert.equal(result.primaryDomain, "general");
});

test("does not match science/economy inside other words (conscience, écouter)", () => {
  const result = routeRequest({
    query: "Il faut écouter la conscience collective",
    locale: "fr-FR",
  });
  assert.equal(result.primaryDomain, "general");
  for (const score of result.scores) assert.deepEqual(score.signals, []);
});

test("still matches plurals and words after an apostrophe", () => {
  const result = routeRequest({
    query: "Les modèles de financement de l'hôpital et des soins",
    locale: "fr-FR",
  });
  assert.equal(result.primaryDomain, "health");
  const health = result.scores.find((s) => s.domain === "health");
  assert.deepEqual(health?.signals.sort(), ["hôpital", "soin"].sort());
  const science = result.scores.find((s) => s.domain === "science");
  assert.deepEqual(science?.signals, ["modèle"]);
});
