# Humanitus Legacy GPT (2020-era compatibility)

This package adds a **compatibility layer**, not a recovered original checkpoint.

## What it supports

- Local GPT-2 inference through Hugging Face Transformers.
- The historic OpenAI Python 0.27.10 Completions API adapter for GPT-3-era model IDs such as `davinci`, subject to current provider availability.

## Historical distinction

GPT-2 was released before 2020 and can be run locally when its weights are downloaded. GPT-3 was introduced in 2020 as a hosted API model family; its weights were not distributed as a normal downloadable Python package. Therefore an API adapter cannot recover private model weights, past account access, or the exact model used by Humanitus.

This repository currently has no verified 2020 Humanitus checkpoint, tokenizer, training corpus, fine-tuning script, or original Python source. The adapter deliberately reports that limitation.

## Install

From the repository root:

```bash
python -m venv .venv
. .venv/bin/activate
pip install -e "./python[dev,local-gpt2]"
pytest python/tests
```

For the historic API adapter instead:

```bash
pip install -e "./python[openai-legacy]"
export OPENAI_API_KEY="..."
```

Do not commit API keys or downloaded model weights.

## Local GPT-2 example

```python
from humanitus_legacy_gpt import HumanitusLegacyEngine

engine = HumanitusLegacyEngine.gpt2(model_id="gpt2")
result = engine.generate(
    "Humanitus: analyse the following problem:",
    max_new_tokens=160,
    temperature=0.7,
)
print(result.text)
```

## GPT-3-era API example

```python
from humanitus_legacy_gpt import HumanitusLegacyEngine

engine = HumanitusLegacyEngine.openai_2020(model="davinci")
result = engine.generate("Humanitus: analyse the following problem:")
print(result.text)
```

The legacy endpoint/model may no longer be enabled by the provider. This package does not claim that a 2020 model remains callable.

## Reconstruction protocol

1. Preserve original Humanitus files unchanged and record hashes.
2. Recover the exact 2020 prompt, system instructions, Python source, model identifier and dependency versions.
3. Identify whether the original used local GPT-2, hosted GPT-3, or another model.
4. Add a provider adapter only after the model identity is evidenced.
5. Compare outputs on a frozen regression corpus before replacing any current engine.

## Scope

The package contains no original Humanitus prompts and does not invent them. It is an isolated adapter to keep the current TypeScript MCP server independent from Python ML dependencies.
