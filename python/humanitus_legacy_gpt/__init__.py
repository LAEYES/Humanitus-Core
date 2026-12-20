"""Legacy GPT adapters for Humanitus.

No model weights or API credentials are bundled with this package.
"""
from .engine import HumanitusLegacyEngine
from .types import GenerationRequest, GenerationResult

__all__ = ["HumanitusLegacyEngine", "GenerationRequest", "GenerationResult"]
