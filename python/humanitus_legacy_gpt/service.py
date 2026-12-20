"""Private HTTP sidecar for one long-lived Humanitus GPT-2 XL process."""
from __future__ import annotations

import hmac
import json
import os
from threading import Lock
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from .engine import HumanitusLegacyEngine

MAX_BODY = 48_000
MAX_PROMPT_CHARS = 12_000
MAX_TOKENS = 512
TOKEN = os.environ.get("HUMANITUS_LLM_TOKEN", "")
INFERENCE_LOCK = Lock()
ENGINE = HumanitusLegacyEngine.gpt2(
    model_id=os.environ.get("HUMANITUS_GPT2_MODEL", "gpt2-xl"),
    device=os.environ.get("HUMANITUS_GPT2_DEVICE", "auto"),
)


class Handler(BaseHTTPRequestHandler):
    def _json(self, status: int, payload: dict) -> None:
        data = json.dumps(payload, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:
        if self.path != "/health":
            self._json(404, {"error": "not_found"})
            return
        self._json(200, {"ok": True, "model": ENGINE.provider.model_id})

    def do_POST(self) -> None:
        if self.path != "/generate":
            self._json(404, {"error": "not_found"})
            return
        supplied = self.headers.get("Authorization", "")
        if not TOKEN or not hmac.compare_digest(supplied, f"Bearer {TOKEN}"):
            self._json(401, {"error": "unauthorized"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length < 1 or length > MAX_BODY:
                self._json(413, {"error": "invalid_body_size"})
                return
            body = json.loads(self.rfile.read(length))
            prompt = body.get("prompt")
            if not isinstance(prompt, str) or not prompt.strip() or len(prompt) > MAX_PROMPT_CHARS:
                self._json(400, {"error": "invalid_prompt"})
                return
            max_tokens = body.get("max_new_tokens", 160)
            if not isinstance(max_tokens, int) or isinstance(max_tokens, bool) or not 1 <= max_tokens <= MAX_TOKENS:
                self._json(400, {"error": "invalid_max_new_tokens"})
                return
            with INFERENCE_LOCK:
                result = ENGINE.generate(
                    prompt,
                    max_new_tokens=max_tokens,
                    temperature=float(body.get("temperature", 0.7)),
                    top_p=float(body.get("top_p", 0.9)),
                )
            self._json(200, {
                "text": result.text,
                "provider": result.provider,
                "model": result.model,
                "finish_reason": result.finish_reason,
                "usage": dict(result.usage),
                "warnings": list(result.warnings),
            })
        except (ValueError, TypeError, json.JSONDecodeError) as exc:
            self._json(400, {"error": "invalid_request", "detail": str(exc)})
        except Exception:
            self._json(503, {"error": "inference_unavailable"})

    def log_message(self, _format: str, *_args) -> None:
        return


if __name__ == "__main__":
    host = os.environ.get("HUMANITUS_LLM_HOST", "127.0.0.1")
    port = int(os.environ.get("HUMANITUS_LLM_PORT", "8790"))
    if not TOKEN:
        raise SystemExit("HUMANITUS_LLM_TOKEN must be set")
    ThreadingHTTPServer((host, port), Handler).serve_forever()
