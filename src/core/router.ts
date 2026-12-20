import {
  HUMANITUS_DOMAINS,
  type DomainScore,
  type HumanitusDomain,
  type HumanitusRequest,
  type RouteDecision,
} from "./types.js";

const DOMAIN_TERMS: Record<Exclude<HumanitusDomain, "general">, string[]> = {
  health: [
    "santé", "sanitaire", "maladie", "maladies", "soin", "soins",
    "hôpital", "épidémie", "pandémie", "vaccin", "vaccination",
    "médicament", "médicaments", "antibiotique", "antimicrobien",
    "résistance", "mortalité", "morbidité", "épidémiologie",
    "health", "disease", "pandemic", "outbreak", "clinical",
  ],
  science: [
    "science", "scientifique", "physique", "mathématique", "biologie",
    "chimie", "recherche", "hypothèse", "expérience", "modèle",
    "quantique", "astrophysique", "scientific", "research",
  ],
  industry: [
    "industrie", "industriel", "ingénierie", "production", "usine",
    "fabrication", "énergie", "infrastructure", "matériau", "procédé",
    "engineering", "manufacturing", "industrial",
  ],
  economy: [
    "économie", "économique", "finance", "financier", "marché",
    "investissement", "budget", "coût", "croissance", "emploi",
    "commerce", "monétaire", "economy", "financial", "market",
  ],
};

function normalize(value: string): string {
  return value
    .toLocaleLowerCase("fr-FR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Splits a query into normalized whole words. Apostrophes, hyphens and
 * punctuation are separators, so "l'hôpital" yields "hopital".
 */
function tokenize(value: string): Set<string> {
  return new Set(normalize(value).split(/[^\p{L}\p{N}]+/u).filter(Boolean));
}

/**
 * Whole-word match with tolerance for regular French/English plurals
 * (-s, -x). Substring matching is deliberately avoided.
 */
function matchesWholeWord(tokens: Set<string>, term: string): boolean {
  return tokens.has(term) || tokens.has(`${term}s`) || tokens.has(`${term}x`);
}

export function routeRequest(request: HumanitusRequest): RouteDecision {
  if (request.requestedDomain) {
    return {
      primaryDomain: request.requestedDomain,
      modules: request.requestedDomain === "general"
        ? ["general"]
        : [request.requestedDomain, "general"],
      scores: HUMANITUS_DOMAINS.map((domain) => ({
        domain,
        score: domain === request.requestedDomain ? 1 : 0,
        signals: [],
      })),
      routingReason: "Domaine explicitement demandé par l'utilisateur.",
    };
  }

  const tokens = tokenize(request.query);
  const scores: DomainScore[] = HUMANITUS_DOMAINS.map((domain) => {
    if (domain === "general") {
      return { domain, score: 0.1, signals: [] };
    }
    const signals = DOMAIN_TERMS[domain]
      .filter((term) => matchesWholeWord(tokens, normalize(term)))
      // "soin" and "soins" are both listed; one word must count once.
      .filter((term, _i, matched) => !matched.some(
        (other) => other !== term && (term === `${other}s` || term === `${other}x`),
      ));
    const score = Math.min(0.98, signals.length * 0.22);
    return { domain, score, signals };
  });

  const specialized = scores
    .filter((entry) => entry.domain !== "general")
    .sort((a, b) => b.score - a.score);
  const best = specialized[0];
  const primaryDomain = best && best.score >= 0.22
    ? best.domain
    : "general";

  const modules = primaryDomain === "general"
    ? ["general" as const]
    : [
        primaryDomain,
        ...specialized
          .filter((entry) => entry.domain !== primaryDomain && entry.score >= 0.44)
          .map((entry) => entry.domain),
        "general" as const,
      ];

  return {
    primaryDomain,
    modules,
    scores,
    routingReason: primaryDomain === "general"
      ? "Aucun signal spécialisé suffisamment fort ; routage vers le moteur général."
      : `Signaux de domaine détectés : ${best?.signals.join(", ") ?? "non précisés"}.`,
  };
}
