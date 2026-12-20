from dataclasses import dataclass, field
from typing import Any, Mapping, Optional

@dataclass(frozen=True)
class GenerationRequest:
    prompt: str
    max_new_tokens: int = 160
    temperature: float = 0.7
    top_p: float = 0.9
    stop: Optional[list[str]] = None
    metadata: Mapping[str, Any] = field(default_factory=dict)

    def __post_init__(self) -> None:
        if not self.prompt.strip():
            raise ValueError("prompt must not be empty")
        if not 1 <= self.max_new_tokens <= 2048:
            raise ValueError("max_new_tokens must be in [1, 2048]")
        if not 0.0 <= self.temperature <= 2.0:
            raise ValueError("temperature must be in [0, 2]")
        if not 0.0 < self.top_p <= 1.0:
            raise ValueError("top_p must be in (0, 1]")

@dataclass(frozen=True)
class GenerationResult:
    text: str
    provider: str
    model: str
    finish_reason: str = "unknown"
    usage: Mapping[str, int] = field(default_factory=dict)
    warnings: tuple[str, ...] = ()
