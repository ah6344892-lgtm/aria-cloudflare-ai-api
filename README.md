# ARIA 8.0 PRO MAX — Cloudflare Workers AI API

High-performance, OpenAI-compatible multi-brain chat + vision AI API running on Cloudflare Workers AI GPUs.

## ARIA 8.0 Vision / Laptop Agent Upgrade

- Dedicated vision model: `@cf/meta/llama-3.2-11b-vision-instruct`
- Multimodal fallback: Llama 4 Scout
- New endpoints: `POST /v1/vision` and `POST /api/vision`
- `/v1/chat/completions` now accepts OpenAI-style `image_url` message parts,
  plus top-level `image`, `image_base64`, `screenshot`, or `images`
- Payload limit raised from 140KB to configurable 2.5MB
  (`MAX_PAYLOAD_BYTES`, maximum 5MB)
- `response_format: {"type":"json_object"}` support for agent actions
- Health endpoint reports vision/agent capabilities
- Worker name corrected to `aria-cloudflare-ai-api`

Example vision request:

```json
{
  "model": "aria-agent",
  "response_format": {"type": "json_object"},
  "messages": [
    {
      "role": "user",
      "content": [
        {"type": "text", "text": "Screen par Save button kahan hai? JSON mein x,y do."},
        {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64,..."}}
      ]
    }
  ]
}
```


## 1. Key Upgrades in 7.0 PRO MAX
- **Verified Cloudflare Workers AI Models**:
  - `llama-3.1-8b` -> `@cf/meta/llama-3.1-8b-instruct-fast` (fast ordinary chat, low neuron usage)
  - `qwen3-30b` -> `@cf/qwen/qwen3-30b-a3b-fp8` (Roman Urdu, Urdu script, video scripting)
  - `llama-3.3-70b` -> `@cf/meta/llama-3.3-70b-instruct-fp8-fast` (research, strong general chat)
  - `qwen-2.5-coder-32b` -> `@cf/qwen/qwen2.5-coder-32b-instruct` (coding & debugging)
  - `qwq-32b` -> `@cf/qwen/qwq-32b` (deep reasoning)
  - `llama-4-scout-17b` -> `@cf/meta/llama-4-scout-17b-16e-instruct` (fast multimodal/multilingual fallback)
  - Backward-compatible aliases preserved: `qwen-2.5-72b`, `deepseek-r1-32b`, `gemma-3-12b`.
- **Intent-Aware Multi-Brain Router (`model: "auto"`)**: Automatically classifies `ordinary_fast`, `coding`, `reasoning`, `research`, `video_scripting`, `roman_urdu`, `urdu_script`, and `general`.
- **Resilience & Quota Protection**: Automatic candidate failover with exponential backoff, per-model timeout, and immediate structured HTTP `429` (`neuron_quota_exceeded`) on Cloudflare error `4006` without wasting retries.
- **Security**: Constant-time `ARIA_API_KEY` verification, configurable `ALLOWED_ORIGINS` CORS, per-IP `RATE_LIMIT_PER_MIN`, 140KB payload guard, Request-ID (`X-Request-Id`) tracing, and SSE streaming.

## 2. Environment Variables & Secrets (`wrangler.toml` / Cloudflare Dashboard)
| Variable / Secret | Default | Description |
| :--- | :--- | :--- |
| `ARIA_API_KEY` (Secret) | *(optional)* | Bearer / `x-api-key` token required for `/v1/*` and `/api/chat` |
| `DEFAULT_MODEL` | `auto` | Default model routing mode |
| `FAST_MODEL` | `@cf/meta/llama-3.1-8b-instruct-fast` | Fast path for short ordinary queries |
| `ROMAN_URDU_MODEL` | `@cf/qwen/qwen3-30b-a3b-fp8` | Roman Urdu, Urdu script, video scripting |
| `STRONG_CHAT_MODEL` | `@cf/meta/llama-3.3-70b-instruct-fp8-fast` | Research & complex general chat |
| `CODING_MODEL` | `@cf/qwen/qwen2.5-coder-32b-instruct` | Code generation & debugging |
| `REASONING_MODEL` | `@cf/qwen/qwq-32b` | Deep reasoning fallback |
| `FALLBACK_MODEL` | `@cf/meta/llama-4-scout-17b-16e-instruct` | General & failover model |
| `ALLOWED_ORIGINS` | `*` | Comma-separated allowed CORS origins |
| `RATE_LIMIT_PER_MIN` | `60` | Per-IP rate limit (10–300) |

## 3. Deploy to Cloudflare Workers
1. Push this folder to your GitHub repository (`aria-cloudflare-ai-api`).
2. Open **Cloudflare Dashboard -> Workers & Pages -> Create -> Import a repository** (or run `npx wrangler deploy`).
3. Add secret `ARIA_API_KEY` under **Settings -> Variables and Secrets** (or `npx wrangler secret put ARIA_API_KEY`).
4. Verify `/health`:
   ```bash
   curl https://<your-worker>.workers.dev/health
   ```

## 4. Endpoints
- `GET /health` — Service status, AI binding check, active routing table.
- `GET /v1/models` — OpenAI-compatible model list (requires `ARIA_API_KEY` if set).
- `POST /v1/chat/completions` — OpenAI-compatible chat completions (supports `stream: true`).
- `POST /api/chat` — Simplified JSON chat endpoint (`{ ok, model, routed_as, request_id, reply }`).
- `POST /v1/vision` — OpenAI-compatible screenshot/image understanding.
- `POST /api/vision` — Simplified vision endpoint.
