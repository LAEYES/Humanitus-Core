# Humanitus Core — MCP plugin

Standalone local MCP plugin for Humanitus Core. It runs over standard input/output and exposes the same deterministic analysis and routing tools as the HTTP server.

## Build

Requirements: Node.js 22.6+ and npm.

```bash
npm install
npm run bundle:plugin
```

The build generates `server/humanitus-mcp.mjs`. The generated bundle is intentionally ignored by Git; distribute the generated plugin directory or package it after building.

## Configure

The plugin manifest points to the local bundled server. Optional private GPT-2 XL sidecar configuration uses `HUMANITUS_LLM_URL` and `HUMANITUS_LLM_TOKEN`.

The plugin does not expose a network listener. The HTTP server's Bearer-token and CORS controls are therefore not part of this local stdio transport.

## Limits

Humanitus Core provides deterministic routing and an analysis framework. It does not retrieve external evidence and marks its output as unverified. Any experimental language-model text is labelled as an unverified draft.
