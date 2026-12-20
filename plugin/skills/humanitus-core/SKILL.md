---
name: humanitus-core
description: Use Humanitus Core routing and structured analysis tools for broad problems across public health, science, industry and economy. Trigger on Humanitus or explicit requests to route or analyze a broad problem.
---

# Humanitus Core

Humanitus Core is a deterministic routing and analysis framework. It selects a domain and returns a structured analysis grid; it does not retrieve or verify external facts. Raw output is marked `C5_UNVERIFIED`.

## Tools

| Tool | Purpose |
|---|---|
| `humanitus_route` | Select the primary domain and complementary modules; show routing signals. |
| `humanitus_analyze` | Return the complete analysis framework, limitations and any safety notice. |
| `humanitus_capabilities` | List domains, tools and implementation limits. |
| `humanitus_models` | Inspect configured model providers and reported availability. |

Domains: `general`, `health`, `science`, `industry`, `economy`. Use `requestedDomain` only when the user explicitly selects a domain or when correcting a clearly incorrect automatic route.

## Method

1. Call `humanitus_route` with the user's original question and locale.
2. Call `humanitus_analyze` and inspect `structuredContent`, including `sections`, `limitations` and `safetyNotice`.
3. If a safety notice is present, apply it before any other analysis. Do not provide individual diagnosis, prescription or dosage decisions.
4. Complete the analysis framework with independently retrieved and cited evidence. Never invent a number or treat Humanitus output as a source.
5. Label claims by their evidence status. Keep unverified hypotheses separate from supported facts.
6. Treat any section named `Brouillon expérimental (..., non vérifié)` as an idea to verify, never as evidence.

## Limits

- Routing is keyword-based. Ambiguous or unrecognized queries may fall back to `general`.
- No dedicated climate or mathematics domain is exposed in this version.
- No external evidence provider is configured in the core.
- Respond in the user's language.
