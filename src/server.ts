import { createHash, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { createMcpExpressApp } from "@modelcontextprotocol/express";
import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";
import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node";
import { McpServer } from "@modelcontextprotocol/server";
import cors from "cors";
import type { Request, Response } from "express";
import { z } from "zod";
import { analyzeRequest } from "./core/analyzer.js";
import { routeRequest } from "./core/router.js";
import { enrichWithLegacyModel } from "./core/llm.js";
import { HUMANITUS_DOMAINS } from "./core/types.js";
import { createDefaultRegistry } from "./evolution/default-registry.js";

const VERSION = "0.1.0";
const MCP_PATH = "/mcp";
const WIDGET_URI = "ui://humanitus/analysis.html";
const widgetHtml = readFileSync(new URL("../public/humanitus.html", import.meta.url), "utf8");
const modelRegistry = createDefaultRegistry();

const domainSchema = z.enum(HUMANITUS_DOMAINS);
const requestSchema = z.object({
  query: z.string().min(3).max(12_000),
  locale: z.string().default("fr-FR"),
  requestedDomain: domainSchema.optional(),
});
const analysisOutputSchema = z.object({
  requestId: z.string(),
  selectedModule: domainSchema,
  domains: z.array(domainSchema),
  summary: z.string(),
  sections: z.array(z.object({
    title: z.string(),
    items: z.array(z.string()),
  })),
  evidenceStatus: z.string(),
  confidence: z.string(),
  safetyNotice: z.string().nullable(),
  limitations: z.array(z.string()),
});

function createHumanitusMcpServer(): McpServer {
  const server = new McpServer({
    name: "humanitus-core",
    version: VERSION,
  });

  registerAppResource(
    server,
    "humanitus-analysis-widget",
    WIDGET_URI,
    { mimeType: RESOURCE_MIME_TYPE },
    async () => ({
      contents: [{
        uri: WIDGET_URI,
        mimeType: RESOURCE_MIME_TYPE,
        text: widgetHtml,
      }],
    }),
  );

  registerAppTool(
    server,
    "humanitus_analyze",
    {
      title: "Analyser avec Humanitus",
      description: "Analyse une question avec Humanitus Core et sélectionne automatiquement le module spécialisé. Retourne un cadre structuré, les limites et les règles de prudence. Cette version ne prétend pas effectuer de recherche documentaire externe.",
      inputSchema: requestSchema,
      outputSchema: analysisOutputSchema,
      _meta: { ui: { resourceUri: WIDGET_URI } },
    },
    async (args) => {
      const framework = analyzeRequest({
        query: args.query,
        locale: args.locale,
        ...(args.requestedDomain ? { requestedDomain: args.requestedDomain } : {}),
      });
      const result = await enrichWithLegacyModel(framework, args.query);
      return {
        content: [{ type: "text", text: result.summary }],
        structuredContent: result,
      };
    },
  );

  registerAppTool(
    server,
    "humanitus_route",
    {
      title: "Identifier le domaine Humanitus",
      description: "Détermine le domaine principal et les modules complémentaires d'une demande, sans produire de conclusion factuelle.",
      inputSchema: {
        query: z.string().min(3).max(12_000),
        locale: z.string().default("fr-FR"),
        requestedDomain: domainSchema.optional(),
      },
      _meta: { ui: { resourceUri: WIDGET_URI } },
      outputSchema: z.object({
        primaryDomain: domainSchema,
        modules: z.array(domainSchema),
        routingReason: z.string(),
        scores: z.array(z.object({
          domain: domainSchema,
          score: z.number(),
          signals: z.array(z.string()),
        })),
      }),
    },
    async (args) => {
      const result = routeRequest({
        query: args.query,
        locale: args.locale,
        ...(args.requestedDomain ? { requestedDomain: args.requestedDomain } : {}),
      });
      return {
        content: [{ type: "text", text: result.routingReason }],
        structuredContent: result,
      };
    },
  );

  registerAppTool(
    server,
    "humanitus_capabilities",
    {
      title: "Capacités Humanitus",
      description: "Liste les domaines, outils et limites fonctionnelles de cette version de Humanitus Core.",
      inputSchema: {},
      _meta: { ui: { resourceUri: WIDGET_URI } },
      outputSchema: z.object({
        name: z.string(),
        version: z.string(),
        domains: z.array(domainSchema),
        tools: z.array(z.string()),
        status: z.string(),
        limitations: z.array(z.string()),
      }),
    },
    async (_args: Record<string, never>) => {
      const result = {
        name: "Humanitus Core",
        version: VERSION,
        domains: [...HUMANITUS_DOMAINS],
        tools: ["humanitus_analyze", "humanitus_route", "humanitus_capabilities"],
        status: "MCP server active; deterministic routing with optional GPT-2 XL sidecar.",
        limitations: [
          "No external evidence search provider configured.",
          "GPT-2 XL inference is optional and requires a separately configured private Python sidecar.",
          "OAuth 2.1 is not implemented; optional bearer token is intended only for controlled single-tenant deployments.",
        ],
      };
      return {
        content: [{ type: "text" as const, text: "Humanitus Core MCP is operational." }],
        structuredContent: result,
      };
    },
  );

  registerAppTool(
    server,
    "humanitus_models",
    {
      title: "Registre des moteurs Humanitus",
      description: "Liste les fournisseurs explicitement configurés et vérifie leur disponibilité. Ne télécharge ni ne démarre aucun modèle.",
      inputSchema: {},
      _meta: { ui: { resourceUri: WIDGET_URI } },
      outputSchema: z.object({
        models: z.array(z.object({
          id: z.string(), provider: z.string(), displayName: z.string(),
          revision: z.string(), capabilities: z.array(z.string()), experimental: z.boolean(),
          health: z.object({ available: z.boolean(), status: z.string(), details: z.string().optional() }),
        })),
        count: z.number(),
      }),
    },
    async (_args: Record<string, never>) => {
      const descriptors = modelRegistry.list();
      const models = await Promise.all(descriptors.map(async (descriptor) => ({
        ...descriptor,
        health: await modelRegistry.health(descriptor.id),
      })));
      const result = { models, count: models.length };
      return {
        content: [{ type: "text" as const, text: models.length
          ? `${models.length} moteur(s) configuré(s) dans Humanitus.`
          : "Aucun fournisseur de modèle configuré. Le registre reste disponible pour de futurs adaptateurs." }],
        structuredContent: result,
      };
    },
  );

  return server;
}

function isAuthorized(request: Request): boolean {
  const expected = process.env.HUMANITUS_API_TOKEN;
  if (!expected) return true;
  const supplied = request.header("authorization") ?? "";
  // Compare fixed-length digests in constant time to avoid leaking prefix matches.
  const a = createHash("sha256").update(supplied).digest();
  const b = createHash("sha256").update(`Bearer ${expected}`).digest();
  return timingSafeEqual(a, b);
}

/**
 * CORS allow-list from HUMANITUS_ALLOWED_ORIGINS (comma-separated).
 * Unset keeps permissive behaviour for local development only.
 */
function corsOrigin(): cors.CorsOptions["origin"] {
  const raw = process.env.HUMANITUS_ALLOWED_ORIGINS?.trim();
  if (!raw) return true;
  return raw.split(",").map((origin) => origin.trim()).filter(Boolean);
}

const port = Number(process.env.PORT ?? 8787);
const host = process.env.HOST ?? "0.0.0.0";
const app = createMcpExpressApp({ host });

if (!process.env.HUMANITUS_API_TOKEN) {
  console.warn("[humanitus] HUMANITUS_API_TOKEN is not set: /mcp is unauthenticated. Do not expose this publicly.");
}

app.use(cors({
  origin: corsOrigin(),
  methods: ["GET", "POST", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Mcp-Session-Id", "Mcp-Protocol-Version"],
  exposedHeaders: ["Mcp-Session-Id"],
}));

app.get("/", (_req: Request, res: Response) => {
  res.json({
    service: "Humanitus Core MCP",
    version: VERSION,
    endpoint: MCP_PATH,
    health: "/health",
  });
});

app.get("/health", (_req: Request, res: Response) => {
  res.json({ ok: true, service: "humanitus-core", version: VERSION });
});

app.all(MCP_PATH, async (req: Request, res: Response) => {
  if (!isAuthorized(req)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  if (!["GET", "POST", "DELETE"].includes(req.method)) {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const server = createHumanitusMcpServer();
  const transport = new NodeStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });

  res.on("close", () => {
    void transport.close().catch(() => undefined);
    void server.close().catch(() => undefined);
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error("Humanitus MCP request failed:", error);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: "2.0",
        error: { code: -32603, message: "Internal server error" },
        id: null,
      });
    }
  }
});

app.listen(port, host, () => {
  console.log(`Humanitus Core MCP listening on http://${host}:${port}${MCP_PATH}`);
});
