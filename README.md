# ARIA 7.0 PRO MAX — Cloudflare Workers AI API

Production-grade, OpenAI-compatible multi-brain AI API running on Cloudflare Workers AI GPUs.

## Architecture & Multi-Brain Routing
- `general_fast`: `@cf/meta/llama-3.1-8b-instruct-fast` -> `gemma-3-12b` -> `llama-4-scout-17b` -> `llama-3.3-70b`
- `coding`: `@cf/qwen/qwen2.5-coder-32b-instruct` -> `qwen-2.5-72b` -> `llama-3.3-70b`
- `roman_urdu` / `urdu_script`: `@cf/qwen/qwen2.5-72b-instruct` -> `llama-3.3-70b` -> `llama-4-scout-17b`
- `complex_reasoning`: `@cf/meta/llama-3.3-70b-instruct-fp8-fast` -> `qwq-32b` -> `qwen-2.5-72b`
- `video_script` / `research`: `@cf/meta/llama-3.3-70b-instruct-fp8-fast` -> `qwen-2.5-72b` -> `mistral-small-3.1-24b`

## Endpoints
- `GET /health` — Service health, routing table, and per-model circuit status
- `GET /health/models` — Authenticated model catalog health (pass `?probe=true` for live fast-model ping)
- `GET /v1/models` — OpenAI-compatible model list
- `POST /v1/chat/completions` — OpenAI-compatible chat completions (supports `stream: true` and optional `task_type`)
- `POST /api/chat` — Simplified ARIA chat endpoint

## Environment Variables & Secrets
- `ARIA_API_KEY` (Secret, required in production): Bearer / `x-api-key` authentication token
- `REQUIRE_AUTH`: `"true"` to fail closed if `ARIA_API_KEY` is unset
- `ALLOWED_ORIGINS`: Comma-separated CORS origins (e.g. `https://your-app.streamlit.app`)
- `RATE_LIMIT_PER_MIN`: Per-IP requests per minute (default `60`)

## Deploy to Cloudflare
1. Push to GitHub and import into **Cloudflare Dashboard -> Workers & Pages -> Create -> Import a repository**, OR run `npx wrangler deploy`.
2. Add Secret `ARIA_API_KEY` in **Settings -> Variables and Secrets** (or `npx wrangler secret put ARIA_API_KEY`).
3. Set `REQUIRE_AUTH = "true"` and `ALLOWED_ORIGINS` for production hardening.
