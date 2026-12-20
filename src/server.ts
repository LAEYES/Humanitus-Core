import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import { analyzeRequest } from "./core/analyzer.js";
import { routeRequest } from "./core/router.js";
import { HUMANITUS_DOMAINS } from "./core/types.js";
import { readFileSync } from "node:fs";

const VERSION = "0.1.0";
const MCP_PATH = "/mcp";
const WIDGET_URI = "ui://humanitus/analysis.html";
const widgetHtml = readFileSync(new URL("../public/humanitus.html", import.meta.url), "utf8");

const domainSchema = z.enum(HUMANITUS_DOMAINS);
const requestSchema = {
  query: z.string().min(3).max(12_000),
  locale: z.string().default("fr-FR"),
  requestedDomain: domainSchema.optional(),
};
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
    {},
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
      const result = analyzeRequest({
        query: args.query,
        locale: args.locale,
        ...(args.requestedDomain ? { requestedDomain: args.requestedDomain } : {}),
      });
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
      inputSchema: requestSchema,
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
      outputSchema: z.object({
        name: z.string(),
        version: z.string(),
        domains: z.array(domainSchema),
        tools: z.array(z.string()),
        status: z.string(),
        limitations: z.array(z.string()),
      }),
    },
    async () => {
      const result = {
        name: "Humanitus Core",
        version: VERSION,
        domains: [...HUMANITUS_DOMAINS],
        tools: ["humanitus_analyze", "humanitus_route", "humanitus_capabilities"],
        status: "MCP server scaffold; deterministic routing and analysis framework active.",
        limitations: [
          "No external evidence search provider configured.",
          "No LLM inference provider configured.",
          "OAuth 2.1 is not implemented; optional bearer token is intended only for controlled single-tenant deployments.",
        ],
      };
      return {
        content: [{ type: "text", text: "Humanitus Core MCP is operational." }],
        structuredContent: result,
      };
    },
  );

  return server;
}

function isAuthorized(request: IncomingMessage): boolean {
  const expected = process.env.HUMANITUS_API_TOKEN;
  if (!expected) return true;
  const authorization = request.headers.authorization ?? "";
  return authorization === `Bearer ${expected}`;
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

const port = Number(process.env.PORT ?? 8787);
const host = process.env.HOST ?? "0.0.0.0";

const httpServer = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

  if (url.pathname === "/health" && req.method === "GET") {
    sendJson(res, 200, { ok: true, service: "humanitus-core", version: VERSION });
    return;
  }

  if (url.pathname === "/" && req.method === "GET") {
    sendJson(res, 200, {
      service: "Humanitus Core MCP",
      version: VERSION,
      endpoint: MCP_PATH,
      health: "/health",
    });
    return;
  }

  if (url.pathname !== MCP_PATH) {
    sendJson(res, 404, { error: "Not found" });
    return;
  }

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "content-type, authorization, mcp-session-id, mcp-protocol-version",
      "Access-Control-Expose-Headers": "Mcp-Session-Id",
    });
    res.end();
    return;
  }

  if (!["GET", "POST", "DELETE"].includes(req.method ?? "")) {
    sendJson(res, 405, { error: "Method not allowed" });
    return;
  }

  if (!isAuthorized(req)) {
    sendJson(res, 401, { error: "Unauthorized" });
    return;
  }

  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id");

  const server = createHumanitusMcpServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  res.on("close", () => {
    void transport.close();
    void server.close();
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res);
  } catch (error) {
    console.error("Humanitus MCP request failed:", error);
    if (!res.headersSent) sendJson(res, 500, { error: "Internal server error" });
  }
});

httpServer.listen(port, host, () => {
  console.log(`Humanitus Core MCP listening on http://${host}:${port}${MCP_PATH}`);
});
