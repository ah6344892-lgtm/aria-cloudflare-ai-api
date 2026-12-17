# ARIA 13.0 GLOBAL — Cloudflare Workers AI API Platform

Chat, vision/screenshot agent, voice, RAG, jobs, memory, prompts/evals,
moderation/PII, billing records, team/fleet aur security — ek hi Worker mein.

> Note: Ye code text-edit se tayyar hai. Live deploy ke baad `/health` par
> `13.0-global` confirm karna lazmi hai. Kuch features durable storage ke
> liye KV/D1/Vectorize bindings mangte hain; binding na ho to memory fallback
> chalega jo Worker restart par reset ho sakta hai.

## Deploy (boss ke steps)
1. ZIP extract karen, folder khol kar **andar ki tamam files/folders select** karen.
2. GitHub repo `aria-cloudflare-ai-api` mein drag-drop upload karke
   **Commit directly to main** karen. Main folder khud drag na karen.
3. Cloudflare khud deploy karega. Phir `/health` khol kar version check karen.
4. Secrets Cloudflare Dashboard → Worker → Settings → Variables and Secrets:
   `ARIA_API_KEY` (master), optional `ARIA_API_KEY_2` (rotation),
   `CLIENT_KEYS_JSON`, `WEBHOOK_SECRET`.

## Auth, client keys, scopes
- Master keys: `ARIA_API_KEY`, `ARIA_API_KEY_2` — full scope. Rotation:
  pehle nayi key `_2` mein dalen, clients update karen, phir purani hata dein.
- Per-client keys secret `CLIENT_KEYS_JSON` mein SHA-256 hash ke saath:
  ```json
  [{"id":"client-1","key_hash":"SHA256_HEX_OF_CLIENT_KEY","scopes":["chat","rag","documents"],"daily_limit":500,"expires_at":"2027-01-01","plan":"pro"}]
  ```
  Hash banane ke liye client key ko kisi SHA-256 tool se hash karen; asal key
  sirf client ko dein, repo/chat mein na likhen. KV bind ho to record
  `client:keyhash:<sha256>` par bhi rakha ja sakta hai.
- Scopes: chat, vision, embeddings, audio, images, documents, rag, agent,
  usage, memory, jobs, prompts, billing, team, feedback, admin.
- CORS default sirf Hamzix domains + localhost. Desktop app (no Origin) chalega.
- Optional security vars: `IP_ALLOWLIST`, `REQUIRE_HMAC=true`
  (headers `x-aria-timestamp`, `x-aria-signature=sha256=HMAC(key, timestamp.body)`).

## Durable storage bindings (boss-only steps)
Cloudflare Dashboard mein bana kar `wrangler.toml` ke commented blocks
uncomment karke IDs dalen:
- **KV** namespace → binding `ARIA_KV` (usage, cache, RAG, memory, jobs, billing, team, audit)
- **D1** database `aria-usage` → binding `DB`, phir ye table banayen:
  ```sql
  CREATE TABLE aria_usage (id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT, client_id TEXT, endpoint TEXT, model TEXT, status INTEGER, latency_ms INTEGER, units INTEGER, created_at TEXT);
  ```
- **Vectorize** index `aria-rag` (dimensions embedding model ke mutabiq, bge-m3 = 1024, cosine) → binding `VECTORIZE`
- **Queue** `aria-jobs` → producer binding `JOB_QUEUE` + consumer
- **Custom domain**: domain pehle Cloudflare zone mein add karen, phir
  `wrangler.toml` mein routes line uncomment karke apna domain likhen
  (maslan `api.hamzixtechstudio.dpdns.org` agar DNS aap ke control mein ho).

## Endpoints
- `GET /health`, `GET /docs`, `GET /playground`, `GET /v1/models`, `GET /v1/usage`
- `POST /v1/chat/completions` (stream, tools/tool_choice, prompt_profile), `/api/chat`
- `POST /v1/vision`, `/api/vision` (image_url / image_base64 / screenshot)
- `POST /v1/embeddings` (bge-m3)
- `POST /v1/audio/transcriptions` (multipart `file` YA JSON `audio_base64`)
- `POST /v1/audio/speech` → `audio_base64`
- `WS /v1/voice/stream` — JSON messages: `{audio_base64, final:true, language:"ur"}`
  → `{type:"transcript"}`, `{type:"response"}`, `{type:"audio"}`.
  Workers WebSocket best-effort hai; lambi recording ke liye transcription endpoint behtar hai.
- `POST /v1/images/generations` (Flux) → `data[0].b64_json`
- `POST /v1/documents/summarize`, `POST /v1/documents/ocr`
  (image OCR vision se; scanned PDF ke pages images bana kar bhejen)
- `POST /v1/rag/ingest` `{id?, text|url, metadata}` · `POST /v1/rag/query` `{question, top_k, document_id?}`
- `POST /v1/agent/run` `{task|messages, tools, tool_results, step}` —
  server tool execute nahi karta; client tool chala kar `tool_results` wapas bhejta hai.
- Memory: `POST/GET /v1/memory/sessions`, `GET/POST/DELETE /v1/memory/sessions/:id`
  (`reply:true` se jawab bhi milega)
- Jobs: `POST /v1/jobs` `{type:"chat|summarize|rag_query", payload, webhook_url}` · `GET /v1/jobs/:id`
  Webhook `x-aria-signature` HMAC ke saath jata hai agar `WEBHOOK_SECRET` set ho.
- Prompts/evals: `POST/GET /v1/prompts`, `POST /v1/evals/run`, `POST /v1/evals/ab`
- `POST /v1/moderation`, `/v1/pii/redact`, `/v1/translate`, `/v1/rerank`, `/v1/classify`
- Billing: `GET /v1/billing/plans`, `GET/POST /v1/billing/invoices` (create admin),
  `POST /v1/billing/checkout`, `POST /v1/billing/webhook`.
  Asal payment ke liye boss ko payment provider account connect karke
  `PAYMENT_PROVIDER_URL` set karna hoga; tab tak checkout 501 deta hai.
- Feedback/dataset: `POST /v1/feedback`, `GET /v1/feedback/export` (admin, JSONL).
  Ye dataset export hai — model fine-tune **nahi** hua. Roman Urdu prompt
  profiles: `roman_urdu`, `urdu_script`, `coding`, `business`, `video`.
- Team/fleet: `POST/GET /v1/team/devices`, `GET /v1/team/roles`
- Admin: `GET /v1/admin/audit-log`, `GET /v1/admin/backup/export`,
  `POST /v1/admin/backup/import`

## Cache, budget, model health
- Deterministic chat (temperature ≤ 0.2), embeddings aur summary cache hote
  hain (KV/memory, `CACHE_TTL_SECONDS`, header `X-ARIA-Cache`).
- Budget vars: `DAILY_REQUEST_LIMIT`, `DAILY_NEURON_ESTIMATE_LIMIT`
  (0 = off), per-client `daily_limit`. Neuron number estimate hai; asal
  quota Cloudflare dashboard se confirm karen.
- Model health: latency/failure par cooldown, fallback order khud adjust hota hai.

## SDKs
- JavaScript: `sdk/javascript/aria.js`
- Python: `sdk/python/aria.py` (`pip install requests`)
- Laravel: `sdk/php-laravel/AriaClient.php` — `config/services.php` mein
  `aria.url` / `aria.key` (env se) set karen.

## Staging + CI
- `wrangler deploy --env staging` se staging Worker.
- `.github/workflows/ci.yml` push par syntax + endpoint static checks chalata hai.


## Enterprise v11
- Encrypted sync: `POST/GET /v1/sync/devices`, `POST/GET/DELETE /v1/sync/blobs`
  (`encrypted_blob` + `nonce`, conflict par 409), `GET /v1/sync/changes?since=`.
  Encryption client-side hai; server plaintext/decrypt nahi karta. Durable sync
  ke liye KV binding lazmi samjhen, warna memory fallback restart par reset hoga.
- Auth: `GET /v1/auth/config`, `POST/DELETE /v1/auth/session`,
  `GET /v1/auth/sso/start`, `GET|POST /v1/auth/sso/callback`,
  `POST /v1/auth/passkey/options`, `POST /v1/auth/passkey/verify`.
  SSO provider, client secret, redirect URI aur passkey RP/verifier boss ko
  configure karna hoga. ID-token JWKS validation production provider ke
  mutabiq verify karna lazmi hai.
- Prompt firewall: chat/vision/agent/documents/RAG par jailbreak, secret-leak
  aur credential-request scan; `POST /v1/security/prompt-firewall`,
  `GET/PUT /v1/security/policy` (PUT admin).
- Observability: `/v1/observability/metrics|traces|logs|otel`,
  `GET /v1/system/self-test`. Traces/logs isolate memory mein hain; long-term
  ke liye OTel payload apne collector ko bhejen.
- Deployment: `GET/PUT /v1/deployment`, version/deployment headers,
  `docs/DEPLOYMENT.md`. Asal canary traffic split Cloudflare Worker gradual
  deployment se hoga.
- Feature flags: `GET/PUT /v1/feature-flags` (global/tenant/client).
- White-label tenants: `GET/POST/PUT/DELETE /v1/tenants/:id`; branding
  `/docs?tenant=ID` aur `/playground?tenant=ID` par lagti hai.
- Marketplace: `GET/POST /v1/marketplace/catalog`,
  `POST /v1/marketplace/install`, `GET /v1/marketplace/installs`.
- Compliance/DR: `/v1/compliance/audit-export`, `/retention`,
  `/data-export`, `/data-delete` (`confirm:"DELETE_MY_DATA"`).
  Backup export/import ab sync/tenant/flags/marketplace records bhi leta hai.
- Load/chaos scripts (deploy ke baad): `scripts/load-test.mjs`,
  `scripts/chaos-check.mjs`. Production par chaos test na chalain.


## Frontier v12
- MCP: `POST /mcp` ya `/v1/mcp` JSON-RPC `initialize`, `tools/list`, `tools/call`.
- A2A: `GET /.well-known/agent.json`, `POST/GET/DELETE /v1/a2a/tasks`.
- Cloud computer/code sandbox: `POST /v1/cloud-computer/jobs`,
  `POST /v1/sandbox/jobs` — external isolated runner lazmi hai; Worker arbitrary
  code ya laptop direct control nahi karta.
- Video/avatar: `POST /v1/video/understand` (frames+transcript),
  `POST /v1/avatar/jobs`, `POST /v1/video/jobs` (external renderer).
- Realtime translation: `POST /v1/translate/realtime`, WS `/v1/translate/stream`.
- Digital employees CRUD/report, IoT devices/webhook, mobile camera task,
  synthetic data, distillation datasets/feedback export, confidential encrypted
  blobs/sessions, SOC events/alerts, data analyst, education/legal/finance,
  accessibility profile/transform, self-improvement report.

## Safety risk table
| Risk | Control |
|---|---|
| Laptop delete/format/system change | API direct destructive action block karta hai (403) |
| Code/cloud/sandbox execution | External isolated runner + risky payload par human approval |
| IoT actuation (lock/door/control) | Pending approval; admin approve kare to hi aage |
| Prompt jailbreak/secret leak | Prompt firewall block + audit |
| Unauthorized client | API key/session auth + scopes + optional HMAC/IP allowlist |
| Abuse/cost | Rate limit + daily/client budget + model cooldown |
| Private data | Client-side encrypted blobs; server decrypt nahi karta |
| Audit trail | Approval, job, SOC aur admin actions audit log mein |

Approval protocol: risky job `pending_approval` status aur `approval_id` dega.
Admin `POST /v1/approvals/:id/approve` ya `/v1/jobs/:id/approve` kare to job
queued hoga; reject/expire par execute nahi hoga.


## Global v13
- Public status: `GET /status` (HTML) aur `GET /v1/status/public` (JSON).
- Platform registry: `/v1/platforms/clients`, `/v1/platforms/plugins`
  (macOS/Linux/Windows/mobile/Chrome/Office/VS Code/WordPress/Laravel).
  Native client packages alag build/release se ayenge.
- Localization: `GET /v1/localization/languages` (20 languages, Urdu Nastaliq
  font metadata), `POST /v1/localization/translate` text/UI strings.
- Offline/on-device model registry: `GET/POST /v1/offline/models`.
- VM simulation: `POST /v1/vm/simulations` isolated external runner job.
- Feedback learning report, federated aggregate (raw data store nahi),
  portable bundle manifest, MDM config.
- SOC2 evidence records/checklist (certification external auditor se),
  bug bounty/security reports, marketplace community, onboarding progress.
- Verticals: POS, school, clinic, property — prompt jawab ya record CRUD.
  Clinic diagnosis/treatment nahi deta.
- 3D/music/maps generation jobs external provider/GPU runner mangte hain.
- Predictive maintenance, performance/battery telemetry.
- Workspace backup/DR: `GET/POST /v1/workspace/backup`, `GET /v1/workspace/dr`.
