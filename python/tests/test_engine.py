import pytest
from humanitus_legacy_gpt.engine import HumanitusLegacyEngine
from humanitus_legacy_gpt.providers import GPT2LocalProvider
from humanitus_legacy_gpt.types import GenerationRequest, GenerationResult

class StubProvider:
    def generate(self, request):
        return GenerationResult(
            text="stub response", provider="stub", model="test-model",
            usage={"completion_tokens": 2}
        )

def test_engine_delegates_to_provider():
    result = HumanitusLegacyEngine(StubProvider()).generate("Hello Humanitus")
    assert result.text == "stub response"
    assert result.provider == "stub"

def test_gpt2_xl_is_the_default_model():
    engine = HumanitusLegacyEngine.gpt2()
    assert isinstance(engine.provider, GPT2LocalProvider)
    assert engine.provider.model_id == "gpt2-xl"

@pytest.mark.parametrize("kwargs", [
    {"max_new_tokens": 0},
    {"max_new_tokens": 2049},
    {"temperature": -0.1},
    {"top_p": 0},
])
def test_request_rejects_invalid_generation_parameters(kwargs):
    with pytest.raises(ValueError):
        GenerationRequest(prompt="test", **kwargs)

def test_request_rejects_empty_prompt():
    with pytest.raises(ValueError):
        GenerationRequest(prompt="   ")
