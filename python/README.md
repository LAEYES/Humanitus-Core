# Humanitus Legacy GPT — GPT-2 XL

This package adds a compatibility layer, not a recovered original Humanitus checkpoint.

## Default model

Humanitus Legacy GPT now selects GPT-2 XL by default (Hugging Face model ID: gpt2-xl), approximately 1.5 billion parameters. The model weights are downloaded on first inference and are not committed to this repository.

GPT-2 XL is a 2019-era base language model. It is not evidence that Humanitus used this exact checkpoint in 2020, and it is not instruction-tuned like a modern assistant model.

## Hardware and memory

GPT-2 XL is substantially heavier than GPT-2 base. Plan for several gigabytes of model weights plus runtime memory; practical inference may require a GPU with sufficient VRAM or CPU offload/quantization. The current adapter loads standard Transformers weights and does not implement quantization or offload. A first download requires network access.

## Install

From the repository root:

    python -m venv .venv
    . .venv/bin/activate
    pip install -e "./python[dev,local-gpt2]"
    pytest python/tests

## Run the default GPT-2 XL model

    from humanitus_legacy_gpt import HumanitusLegacyEngine

    engine = HumanitusLegacyEngine.gpt2()
    result = engine.generate(
        "Humanitus: analyse the following problem:",
        max_new_tokens=160,
        temperature=0.7,
    )
    print(result.text)

You can explicitly select another compatible Transformers causal language model by passing its Hugging Face model ID to gpt2(model_id=...).

## Optional historic GPT-3-era API adapter

Install the historic API adapter with:

    pip install -e "./python[openai-legacy]"
    export OPENAI_API_KEY="..."

The historic API/model may no longer be enabled. GPT-3 weights were hosted, not distributed as a normal downloadable Python package.

## Historical reconstruction status

No verified 2020 Humanitus checkpoint, tokenizer, training corpus, fine-tuning script, original Python source, or exact model identifier has yet been recovered. Preserve original files unchanged, record hashes, recover original prompts and dependencies, then compare outputs on a frozen regression corpus before replacing any current engine.

The Python package remains isolated from the TypeScript MCP server; it does not yet expose a network inference service or automatically connect to the MCP tools.

## MCP + GPT-2 XL sidecar

The TypeScript MCP server can call a separate, long-lived Python inference process. This avoids loading 1.5B parameters in Node or reloading weights on every tool call.

Install the model extra in the Python environment, then set the same high-entropy secret in both services:

    pip install -e "./python[local-gpt2]"
    export HUMANITUS_LLM_TOKEN="replace-with-a-long-random-secret"
    python -m humanitus_legacy_gpt.service

The sidecar binds to 127.0.0.1:8790 by default. Configure the MCP process with the same HUMANITUS_LLM_TOKEN and HUMANITUS_LLM_URL=http://127.0.0.1:8790. Do not expose the sidecar publicly. The first generation downloads model weights; allow substantial RAM/VRAM and startup time. The MCP request has a 90-second timeout and falls back to the deterministic framework if the sidecar is unavailable.

GPT-2 XL is a base model, not an instruction-tuned assistant. Generated text is unverified and must not be presented as evidence or used for medical decisions. The original 2020 Humanitus checkpoint remains unrecovered.
