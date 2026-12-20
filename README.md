# Humanitus Core

Humanitus Core is the general-purpose analysis engine. Domain modules extend the core without duplicating routing, evidence contracts, or validation rules.

This repository currently contains the first ChatGPT-compatible MCP integration scaffold.

## Architecture

- `src/core/types.ts`: shared domain and result contracts.
- `src/core/router.ts`: deterministic domain routing.
- `src/core/analyzer.ts`: structured analysis framework and safety notices.
- `src/server.ts`: stateless Streamable HTTP MCP server.
- `src/stdio.ts`: local stdio MCP entrypoint for the standalone plugin.
- `plugin/`: Claude plugin manifest, skill, widget and MCP configuration; generate its server bundle with `npm run bundle:plugin`.
- `public/humanitus.html`: optional MCP Apps widget.
- `tests/`: routing and safety regression tests.

Initial domains: `general`, `health`, `science`, `industry`, `economy`.


## Evolution Engine (initial foundation)

The evolution layer introduces provider-neutral contracts without making any model a permanent dependency:

- `src/evolution/types.ts`: provider, generation, health and evaluation contracts.
- `src/evolution/registry.ts`: explicit in-memory provider registration and health lookup.
- `src/evolution/sidecar-provider.ts`: optional adapter for the private Python GPT-2 XL sidecar.
- `src/evolution/default-registry.ts`: registers the sidecar only when its URL and token are configured.
- MCP tool `humanitus_models`: lists configured providers and their reported health.
- `src/evolution/evaluator.ts`: sequential benchmark execution with latency and optional exact-match reporting.
- `src/evolution/lineage.ts`: SHA-256 dataset/output fingerprints and run metadata.
- `tests/evolution.test.ts`: registry and lineage regression tests.

This is an experimental foundation, not an autonomous learning system. It does not train models, modify its own code, promote model versions, or claim that exact-match/latency scores measure factual quality. Provider registration and model promotion remain explicit engineering actions. The existing GPT-2 XL sidecar can now be registered as an experimental provider when `HUMANITUS_LLM_URL` and `HUMANITUS_LLM_TOKEN` are configured. The MCP tool `humanitus_models` reports the configured provider and sidecar reachability. A healthy HTTP response does not prove that model weights are loaded or that inference quality is acceptable.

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
- `HUMANITUS_API_TOKEN` optionally enables a static Bearer-token gate for controlled, single-tenant deployments; token comparison uses fixed-length SHA-256 digests and constant-time comparison.
- `HUMANITUS_ALLOWED_ORIGINS` accepts a comma-separated CORS allow-list. An empty value preserves permissive local-development behaviour only; set explicit production origins.
- For multi-user distribution or customer-specific data, implement OAuth 2.1 and per-user authorization before publication.
- Restrict CORS and allowed hosts to the actual deployment environment before production.
- The initial tools are read-only and do not access personal records or execute external actions.

## Current implementation limits

This is an executable routing and analysis-framework scaffold, not yet a full research agent. It does not call an LLM, retrieve live WHO/Lancet publications, or certify factual claims. It explicitly marks outputs C5 until a verifiable evidence pipeline is connected.

## License

Apache-2.0. See [LICENSE](LICENSE).

## Foundation Kernel v1

The foundation kernel adds deterministic, provider-neutral contracts for evidence provenance and claim validation:

- `src/foundation/contracts.ts`: typed evidence, claim, analysis and validation contracts.
- `src/foundation/evidence.ts`: HTTP(S) source, timestamp, metadata and SHA-256 fingerprint validation.
- `src/foundation/quality-gate.ts`: claim/evidence referential integrity and confidence-bound checks.
- `src/foundation/pipeline.ts`: deterministic quality report before downstream use.
- `tests/foundation.test.ts`: regression tests for accepted and rejected evidence/claim structures.

The quality gate validates structure and provenance only. It does not prove that a source is authentic, that an excerpt supports a claim, or that a claim is true. Those require retrieval, source verification and semantic entailment checks in later modules.


## Scientific Core v1

The scientific kernel provides deterministic SI dimensional algebra and quantity arithmetic:

- `src/science/dimensions.ts`: seven-axis SI dimension vectors (m, kg, s, A, K, mol, cd) and exponent algebra.
- `src/science/units.ts`: explicit unit registry and compatible-unit conversion to coherent SI units.
- `src/science/quantity.ts`: dimension-aware addition, subtraction, multiplication and division.
- `tests/science.test.ts`: conversion, dimensional consistency, arithmetic and uncertainty regression tests.

Uncertainties are absolute standard uncertainties. Multiplication and division use first-order propagation assuming statistically independent inputs; covariance is not modelled in v1. The implementation uses JavaScript IEEE-754 numbers and does not claim arbitrary precision or metrological certification. Affine temperature scales (such as degrees Celsius) are intentionally excluded from this multiplicative conversion registry.


### Scientific precision extension

The Scientific Core v1 extension adds:

- `src/science/rational.ts`: exact rational arithmetic using arbitrary-size BigInt numerator/denominator values, including decimal and scientific-notation parsing.
- Covariance-aware first-order uncertainty propagation for addition, subtraction, multiplication and division. The supplied covariance is expressed in coherent SI units and checked against the Cauchy–Schwarz bound.

The rational type provides exact arithmetic for rational inputs; conversion to JavaScript number is explicitly lossy. Quantity and uncertainty propagation still use IEEE-754 numbers. First-order propagation is an approximation and is not suitable without further analysis for strongly nonlinear models, non-Gaussian distributions, or near-singular denominators. A full covariance-matrix API and affine temperature units remain future work.


### Scientific Core v2 — exact intervals and affine units

- `src/science/interval.ts`: closed interval arithmetic over exact rational endpoints, including addition, subtraction, multiplication and division. Division rejects any denominator interval containing zero.
- `src/science/affine-units.ts`: exact Celsius/Fahrenheit/Kelvin conversion using scale and offset; affine temperature conversions are kept separate from multiplicative unit conversion.
- `tests/science-v2.test.ts`: endpoint, sign-change, zero-crossing and temperature conversion tests.

Interval endpoints and arithmetic are exact for rational inputs. This does not by itself certify a physical model or measurement bounds: the caller must justify the input intervals. The API currently supports scalar intervals, not a full interval automatic-differentiation or matrix engine.
