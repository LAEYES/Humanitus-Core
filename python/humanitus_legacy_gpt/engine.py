from __future__ import annotations
from .providers import DEFAULT_GPT2_MODEL, GPT2LocalProvider, OpenAILegacyCompletionProvider, TextProvider
from .types import GenerationRequest, GenerationResult

class HumanitusLegacyEngine:
    """Minimal facade; Humanitus prompts and routing are supplied separately."""
    def __init__(self, provider: TextProvider) -> None:
        self.provider = provider

    @classmethod
    def gpt2(cls, model_id: str = DEFAULT_GPT2_MODEL, device: str = "auto") -> "HumanitusLegacyEngine":
        return cls(GPT2LocalProvider(model_id=model_id, device=device))

    @classmethod
    def openai_2020(cls, model: str = "davinci") -> "HumanitusLegacyEngine":
        return cls(OpenAILegacyCompletionProvider(model=model))

    def generate(self, prompt: str, **kwargs) -> GenerationResult:
        return self.provider.generate(GenerationRequest(prompt=prompt, **kwargs))
