import { randomUUID } from "node:crypto";
import { routeRequest } from "./router.js";
import type {
  HumanitusAnalysis,
  HumanitusDomain,
  HumanitusRequest,
} from "./types.js";

const PERSONAL_MEDICAL_PATTERN =
  /\b(mon traitement|ma dose|mes symptomes|mes resultats|mon diagnostic|dois-je prendre|que dois-je prendre|j'ai mal|je suis malade)\b/i;

const SELF_HARM_PATTERN =
  /\b(suicide|suicidaire|automutilation|me faire du mal|envie de mourir|troubles alimentaires)\b/i;

function healthNotice(query: string, domain: HumanitusDomain): string | null {
  if (domain !== "health") return null;
  if (SELF_HARM_PATTERN.test(query)) {
    return "Sujet nécessitant une réponse de soutien et une orientation vers des services d'aide adaptés. Cette application ne fournit aucune méthode ni instruction d'automutilation.";
  }
  if (PERSONAL_MEDICAL_PATTERN.test(query)) {
    return "Cette application analyse les politiques et données de santé publique, pas les situations médicales individuelles. Pour un diagnostic, un symptôme ou un traitement, contactez un professionnel de santé.";
  }
  return "Analyse de santé publique uniquement : aucune prescription, posologie ou décision médicale individuelle.";
}

export function analyzeRequest(request: HumanitusRequest): HumanitusAnalysis {
  const route = routeRequest(request);
  const safetyNotice = healthNotice(request.query, route.primaryDomain);

  const sections = route.primaryDomain === "health"
    ? [
        {
          title: "Fardeau sanitaire",
          items: [
            "Quantifier les cas, décès, DALY et coûts à partir de sources datées.",
            "Identifier les populations, territoires et groupes d'âge les plus touchés.",
            "Comparer les tendances temporelles et signaler les ruptures de série.",
          ],
        },
        {
          title: "Causes et déterminants",
          items: [
            "Distinguer déterminants biologiques, organisation des soins et facteurs structurels.",
            "Examiner pourquoi les interventions efficaces ne sont pas déployées à l'échelle requise.",
          ],
        },
        {
          title: "Interventions et arbitrages",
          items: [
            "Évaluer impact, faisabilité, coûts, risques, équité et niveau de preuve.",
            "Distinguer essais randomisés, méta-analyses, cohortes, observations et avis d'experts.",
            "Présenter les arguments concurrents pour les politiques disputées.",
          ],
        },
        {
          title: "Sources à mobiliser",
          items: [
            "Priorité : OMS et publications de The Lancet.",
            "Puis NEJM, BMJ, Nature Medicine, IHME/GBD et organismes de programmes.",
            "Vérifier la date, la méthode, les limites et l'indépendance de chaque source.",
          ],
        },
      ]
    : [
        {
          title: "Cadrage",
          items: [
            "Définir le problème, le périmètre, les acteurs et l'horizon temporel.",
            "Séparer les faits observés, les hypothèses, les annonces et les inférences.",
          ],
        },
        {
          title: "Analyse systémique",
          items: [
            "Identifier les mécanismes causaux, contraintes, dépendances et effets de second ordre.",
            "Examiner les facteurs techniques, économiques, institutionnels et humains pertinents.",
          ],
        },
        {
          title: "Évaluation",
          items: [
            "Comparer les options selon impact, faisabilité, coût, risque et réversibilité.",
            "Expliciter les hypothèses, les données manquantes et les signaux qui pourraient invalider une conclusion.",
          ],
        },
      ];

  return {
    requestId: randomUUID(),
    selectedModule: route.primaryDomain,
    domains: route.modules,
    summary: `Humanitus Core a routé la demande vers le module ${route.primaryDomain}. ${route.routingReason}`,
    sections,
    evidenceStatus: "Aucune source externe n'a été interrogée par ce serveur. Les faits, chiffres et références doivent être recherchés et vérifiés avant toute conclusion factuelle.",
    confidence: "C5_UNVERIFIED",
    safetyNotice,
    limitations: [
      "Cette version fournit le routage et un cadre d'analyse ; elle n'intègre pas encore de moteur de recherche documentaire ni de fournisseur LLM.",
      "Aucun chiffre, résultat d'étude ou fait contemporain n'est inventé ou certifié.",
      "La classification de confiance reste C5 tant qu'une preuve vérifiable n'est pas attachée à la conclusion.",
    ],
  };
}
