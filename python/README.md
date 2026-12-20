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
