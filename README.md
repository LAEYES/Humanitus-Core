# Humanitus Core

Humanitus Core is the general-purpose analysis engine. Domain modules extend the core without duplicating routing, evidence contracts, or validation rules.

This repository currently contains the first ChatGPT-compatible MCP integration scaffold.

## Architecture

- `src/core/types.ts`: shared domain and result contracts.
- `src/core/router.ts`: deterministic domain routing.
- `src/core/analyzer.ts`: structured analysis framework and safety notices.
- `src/server.ts`: stateless Streamable HTTP MCP server.
- `public/humanitus.html`: optional MCP Apps widget.
- `tests/`: routing and safety regression tests.

Initial domains: `general`, `health`, `science`, `industry`, `economy`.


## Evolution Engine (initial foundation)

The evolution layer introduces provider-neutral contracts without making any model a permanent dependency:

- `src/evolution/types.ts`: provider, generation, health and evaluation contracts.
- `src/evolution/registry.ts`: explicit in-memory provider registration and health lookup.
- `src/evolution/evaluator.ts`: sequential benchmark execution with latency and optional exact-match reporting.
- `src/evolution/lineage.ts`: SHA-256 dataset/output fingerprints and run metadata.
- `tests/evolution.test.ts`: registry and lineage regression tests.

This is an experimental foundation, not an autonomous learning system. It does not train models, modify its own code, promote model versions, or claim that exact-match/latency scores measure factual quality. Provider registration and model promotion remain explicit engineering actions. The existing GPT-2 XL sidecar remains optional and is not yet registered as a provider in this evolution registry.

## Requirements

- Node.js 22.6+
- npm

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

The server exposes:

- `GET /`: service information
- `GET /health`: health check
- `POST /mcp`: MCP Streamable HTTP endpoint

For a production build:

```bash
npm run check
npm start
```

## MCP tools

- `humanitus_analyze`: route a question and return a structured analysis framework.
- `humanitus_route`: inspect the selected domain and routing signals.
- `humanitus_capabilities`: inspect available modules and implementation status.

## Connect to ChatGPT

1. Deploy this service to a publicly reachable HTTPS origin.
2. Configure the ChatGPT custom MCP app with the endpoint URL ending in `/mcp`.
3. Test the three tools in the ChatGPT app configuration.
4. For a tool that returns UI, verify that the Humanitus analysis widget renders.
5. Keep the health endpoint separate from the MCP endpoint.

The server uses the official MCP TypeScript SDK and Apps SDK resource helpers. The widget uses the MCP Apps `ui/*` bridge.

## Security

- Do not commit credentials.
- `HUMANITUS_API_TOKEN` optionally enables a static Bearer-token gate for controlled, single-tenant deployments.
- For multi-user distribution or customer-specific data, implement OAuth 2.1 and per-user authorization before publication.
- Restrict CORS and allowed hosts to the actual deployment environment before production.
- The initial tools are read-only and do not access personal records or execute external actions.

## Current implementation limits

This is an executable routing and analysis-framework scaffold, not yet a full research agent. It does not call an LLM, retrieve live WHO/Lancet publications, or certify factual claims. It explicitly marks outputs C5 until a verifiable evidence pipeline is connected.

## License

Apache-2.0. See [LICENSE](LICENSE).
