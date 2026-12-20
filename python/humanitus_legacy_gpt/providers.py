"""Optional provider adapters. Imports are delayed so the core has no hard ML dependency."""
from __future__ import annotations

import os
from typing import Protocol
from .types import GenerationRequest, GenerationResult

class TextProvider(Protocol):
    def generate(self, request: GenerationRequest) -> GenerationResult: ...

class GPT2LocalProvider:
    """Local GPT-2 inference via Hugging Face Transformers; downloads weights on first use."""
    def __init__(self, model_id: str = "gpt2", device: str = "auto") -> None:
        self.model_id = model_id
        self.device = device
        self._tokenizer = None
        self._model = None

    def _load(self) -> None:
        if self._model is not None:
            return
        try:
            import torch
            from transformers import AutoModelForCausalLM, AutoTokenizer
        except ImportError as exc:
            raise RuntimeError(
                "Install the local extra: pip install '.[local-gpt2]'"
            ) from exc
        self._tokenizer = AutoTokenizer.from_pretrained(self.model_id)
        self._model = AutoModelForCausalLM.from_pretrained(self.model_id)
        if self.device == "auto":
            self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self._model.to(self.device)
        self._model.eval()

    def generate(self, request: GenerationRequest) -> GenerationResult:
        self._load()
        import torch
        encoded = self._tokenizer(request.prompt, return_tensors="pt")
        encoded = {key: value.to(self.device) for key, value in encoded.items()}
        with torch.inference_mode():
            output = self._model.generate(
                **encoded,
                max_new_tokens=request.max_new_tokens,
                do_sample=request.temperature > 0,
                temperature=max(request.temperature, 1e-5),
                top_p=request.top_p,
                pad_token_id=self._tokenizer.eos_token_id,
                eos_token_id=self._tokenizer.eos_token_id,
            )
        prompt_len = encoded["input_ids"].shape[1]
        generated = output[0][prompt_len:]
        text = self._tokenizer.decode(generated, skip_special_tokens=True)
        return GenerationResult(
            text=text,
            provider="huggingface-transformers",
            model=self.model_id,
            finish_reason="eos_or_token_limit",
            usage={"completion_tokens": int(generated.shape[0])},
            warnings=("GPT-2 is a 2019-era base language model, not the original Humanitus checkpoint.",),
        )

class OpenAILegacyCompletionProvider:
    """Adapter for the pre-1.0 OpenAI Python SDK Completions API (GPT-3-era models)."""
    def __init__(self, model: str = "davinci") -> None:
        self.model = model

    def generate(self, request: GenerationRequest) -> GenerationResult:
        if not os.getenv("OPENAI_API_KEY"):
            raise RuntimeError("OPENAI_API_KEY is required for the remote legacy provider.")
        try:
            import openai
        except ImportError as exc:
            raise RuntimeError(
                "Install the legacy SDK extra: pip install '.[openai-legacy]'"
            ) from exc
        # The 0.27.x SDK uses the historic Completion endpoint, not Chat Completions.
        openai.api_key = os.environ["OPENAI_API_KEY"]
        response = openai.Completion.create(
            model=self.model,
            prompt=request.prompt,
            max_tokens=request.max_new_tokens,
            temperature=request.temperature,
            top_p=request.top_p,
            stop=request.stop,
        )
        choice = response["choices"][0]
        usage = response.get("usage", {})
        return GenerationResult(
            text=choice.get("text", ""),
            provider="openai-legacy-completions",
            model=self.model,
            finish_reason=choice.get("finish_reason", "unknown"),
            usage={
                "prompt_tokens": int(usage.get("prompt_tokens", 0)),
                "completion_tokens": int(usage.get("completion_tokens", 0)),
                "total_tokens": int(usage.get("total_tokens", 0)),
            },
            warnings=("Historic GPT-3-era endpoint; availability depends on current provider access and model retirement status.",),
        )
