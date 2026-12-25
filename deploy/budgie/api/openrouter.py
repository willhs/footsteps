"""The one call out to a model, through OpenRouter."""
from __future__ import annotations

import json
import os
import urllib.request

MODEL = os.environ.get("DAY_MODEL", "anthropic/claude-haiku-5.5")
FALLBACK_MODEL = os.environ.get("DAY_FALLBACK_MODEL", "anthropic/claude-sonnet-5.5")
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
KEY_ENV = "OPENROUTER_API_KEY"


def live() -> bool:
    """Whether this server has a key, so can generate anything."""
    return bool(os.environ.get(KEY_ENV))


def call_model(system: str, user: str, schema: dict, name: str) -> tuple[dict, str]:
    """One call to OpenRouter (OpenAI-style chat completions), JSON schema output,
    with OpenRouter's model fallback list. Returns the answer and the model that wrote it."""
    payload = {
        "models": [MODEL, FALLBACK_MODEL],
        "max_tokens": 4000,
        "reasoning": {"effort": "low"},
        "response_format": {
            "type": "json_schema",
            "json_schema": {"name": name, "strict": True, "schema": schema},
        },
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
    }
    req = urllib.request.Request(
        OPENROUTER_URL,
        data=json.dumps(payload).encode(),
        headers={
            "Authorization": f"Bearer {os.environ[KEY_ENV]}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://footsteps.willhs.me",
            "X-Title": "Footsteps of Time",
        },
    )
    with urllib.request.urlopen(req, timeout=90) as res:
        body = json.load(res)
    choice = body["choices"][0]
    if choice.get("finish_reason") in ("content_filter", "refusal"):
        raise RuntimeError("The model declined this request.")
    return json.loads(choice["message"]["content"]), body.get("model", MODEL)
