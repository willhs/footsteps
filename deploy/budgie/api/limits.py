"""Every limit on the way from a request to a stored answer. A value is set here and nowhere else; each says what
enforces it.

Retries: there are none here. A request makes at most one paid call (OpenRouter's fallback list, openrouter.py, is
the only second try), requests for the same answer share that call (answers.py), and repeats after a failure count
against the spend caps like any other call.
"""
from __future__ import annotations

import os

# --- spend: budget.reserve_generation, before every paid call -------------------------------------
DAILY_CAP = int(os.environ.get("DAY_DAILY_CAP", "150"))                 # new days per UTC day
GAPFILL_DAILY_CAP = int(os.environ.get("DAY_GAPFILL_DAILY_CAP", "50"))  # new atlas gap-fills per UTC day
PER_IP_PER_HOUR = 30  # new answers for one visitor, counted per cap

# --- time -----------------------------------------------------------------------------------------
REQUEST_TIMEOUT_S = 30  # receiving a whole request, and any one silent wait on a visitor's socket: day_api.Handler
MODEL_TIMEOUT_S = 90    # one model call, start to last byte: openrouter.call_model
STORE_TIMEOUT_S = 10    # waiting for another request's write to the sqlite file: store.db
BUSY_LINGER_S = 1       # waiting for a turned-away visitor to finish sending: day_api.Server

# --- threads --------------------------------------------------------------------------------------
MAX_THREADS = 32   # connections served at once: day_api.Server
MAX_REFUSALS = 32  # connections being told "busy" at once; past this they are told without waiting: day_api.Server
# Connections that may queue to be accepted, so a burst gets a reply rather than a reset: day_api.Server. Room for
# everyone who can be served or told "busy" at once (the standard library's own 5 resets a burst of 8).
LISTEN_BACKLOG = MAX_THREADS + MAX_REFUSALS

# --- size -----------------------------------------------------------------------------------------
MAX_BODY_BYTES = 8192           # a request's body: day_api.Handler
MAX_TOKENS = 4000               # what the model may write: openrouter.call_model
MAX_REPLY_BYTES = 512 * 1024    # what is read back from it, many times what MAX_TOKENS comes to: openrouter.call_model
# The user message (facts) stays under this many tokens, estimated at 4 characters each: day_prompt.fit_budget, which
# drops recorded societies, furthest down the ranking first, until it fits. The system prompt is extra.
PROMPT_TOKEN_BUDGET = 2000
CHARS_PER_TOKEN = 4
