"""The one call out to a model, through OpenRouter, within limits.py's time and size."""
from __future__ import annotations

import json
import os
import threading
import time
import urllib.request
from concurrent.futures import Future

import limits

MODEL = os.environ.get("DAY_MODEL", "anthropic/claude-haiku-5.5")
FALLBACK_MODEL = os.environ.get("DAY_FALLBACK_MODEL", "anthropic/claude-sonnet-5.5")
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
KEY_ENV = "OPENROUTER_API_KEY"
READ_BYTES = 65536  # the most taken from the reply in one read


def live() -> bool:
    """Whether this server has a key, so can generate anything."""
    return bool(os.environ.get(KEY_ENV))


def _reply(req: urllib.request.Request) -> bytes:
    """The whole reply, or an error once limits.MODEL_TIMEOUT_S or limits.MAX_REPLY_BYTES is passed. urlopen's timeout
    bounds each wait, not the call, so a reply that trickles would never end: it is read on a thread of its own, which
    the caller stops waiting for when the time is up."""
    deadline = time.monotonic() + limits.MODEL_TIMEOUT_S
    result: Future = Future()

    def read() -> None:
        try:
            with urllib.request.urlopen(req, timeout=limits.MODEL_TIMEOUT_S) as res:
                reply = bytearray()
                while chunk := res.read1(READ_BYTES):
                    reply += chunk
                    if len(reply) > limits.MAX_REPLY_BYTES:
                        raise RuntimeError("The model's reply is too large.")
                    if time.monotonic() > deadline:
                        raise TimeoutError("The model took too long.")
            result.set_result(bytes(reply))
        except BaseException as e:  # hand it to the caller
            result.set_exception(e)

    threading.Thread(target=read, daemon=True).start()
    return result.result(timeout=limits.MODEL_TIMEOUT_S)


def call_model(system: str, user: str, schema: dict, name: str) -> tuple[dict, str]:
    """One call to OpenRouter (OpenAI-style chat completions), JSON schema output,
    with OpenRouter's model fallback list. Returns the answer and the model that wrote it;
    whether the answer is a usable one is for the caller to check."""
    payload = {
        "models": [MODEL, FALLBACK_MODEL],
        "max_tokens": limits.MAX_TOKENS,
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
    body = json.loads(_reply(req))
    choice = body["choices"][0]
    if choice.get("finish_reason") in ("content_filter", "refusal"):
        raise RuntimeError("The model declined this request.")
    if choice.get("finish_reason") == "error":
        raise RuntimeError("The model's answer broke off.")
    return json.loads(choice["message"]["content"]), body.get("model", MODEL)
