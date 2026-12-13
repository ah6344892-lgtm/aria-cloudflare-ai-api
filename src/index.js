/**
 * ARIA 7.0 PRO MAX — Production Multi-Brain Cloudflare Workers AI API
 * - Intelligent multi-brain intent routing (fast general, coding, complex reasoning, research,
 *   Pakistani Roman Urdu, Urdu script, video scripting, content creation)
 * - Circuit-breaker model health tracking + exponential backoff + automatic fallback
 * - Timing-safe API key authentication + configurable CORS + sliding-window rate limiting
 * - Strict payload & token validation + X-Request-Id tracking + structured error responses
 * - OpenAI-compatible /v1/chat/completions (streaming & non-streaming), /api/chat, /v1/models, /health, /health/models
 */

const SERVICE_NAME = "ARIA 7.0 PRO MAX — Multi-Brain Cloudflare Workers AI API";
const SERVICE_VERSION = "7.0.0";

const MODEL_ALIASES = {
  "llama-3.1-8b": "@cf/meta/llama-3.1-8b-instruct-fast",
  "gemma-3-12b": "@cf/google/gemma-3-12b-it",
  "llama-4-scout-17b": "@cf/meta/llama-4-scout-17b-16e-instruct",
  "mistral-small-24b": "@cf/mistralai/mistral-small-3.1-24b-instruct",
  "qwen-2.5-coder-32b": "@cf/qwen/qwen2.5-coder-32b-instruct",
  "qwq-32b": "@cf/qwen/qwq-32b",
  "deepseek-r1-32b": "@cf/deepseek-ai/deepseek-r1-distill-qwen-32b",
  "llama-3.3-70b": "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "qwen-2.5-72b": "@cf/qwen/qwen2.5-72b-instruct",
};

const MODEL_METADATA = {
  "llama-3.1-8b": { tier: "fast", strengths: ["general", "fast_chat"], timeoutMs: 15000 },
  "gemma-3-12b": { tier: "fast", strengths: ["general", "content"], timeoutMs: 18000 },
  "llama-4-scout-17b": { tier: "balanced", strengths: ["multilingual", "general"], timeoutMs: 22000 },
  "mistral-small-24b": { tier: "balanced", strengths: ["content", "video_script"], timeoutMs: 25000 },
  "qwen-2.5-coder-32b": { tier: "specialist", strengths: ["coding", "debugging"], timeoutMs: 45000 },
  "qwq-32b": { tier: "reasoning", strengths: ["complex_reasoning", "math"], timeoutMs: 45000 },
  "deepseek-r1-32b": { tier: "reasoning", strengths: ["complex_reasoning", "math"], timeoutMs: 45000 },
  "llama-3.3-70b": { tier: "flagship", strengths: ["research", "content", "video_script", "general"], timeoutMs: 35000 },
  "qwen-2.5-72b": { tier: "flagship", strengths: ["roman_urdu", "urdu_script", "multilingual", "reasoning"], timeoutMs: 38000 },
};

const CODING_REGEX =
  /```|(?:\b(?:python|javascript|typescript|php|laravel|livewire|html|css|sql|bash|powershell|react|node|api|endpoint|function|class|def |import |const |async |debug|refactor|bug|error|traceback|syntax|regex|ffmpeg|git|docker|json|script|code|coding|website|cart|responsive|streamlit|cloudflare|wrangler)\b)/i;

const REASONING_REGEX =
  /\b(?:analyze|analysis|architecture|compare|comparison|trade-?off|derive|proof|theorem|algorithm|optimize|benchmark|strategy|roadmap|diagnose|root cause|step[- ]by[- ]step|evaluate|pros and cons|why does|how would you design)\b/i;

const VIDEO_CONTENT_REGEX =
  /\b(?:video|reel|short|shorts|youtube|tiktok|storyboard|voiceover|narration|hook|script|caption|subtitles|thumbnail|seo|blog|article|copywriting|social media|post)\b/i;

const RESEARCH_REGEX =
  /\b(?:research|summarize|summary|latest|trends|report|market|deep dive|literature|sources|citations|overview)\b/i;

const URDU_SCRIPT_REGEX = /[\u0600-\u06FF]/;

const ROMAN_URDU_REGEX =
  /\b(?:kya|kia|kaise|kasy|kaisi|hai|hy|hain|hn|ho|hoon|main|ma|mein|me|tum|aap|ap|kar|kr|karo|kro|kren|karna|krna|krta|krti|bnani|banani|banao|bana|bnayen|nahi|ni|nhi|theek|thik|acha|accha|bhai|yaar|boss|samjhao|batao|btayen|likho|likhen|chahiye|chahie|masla|kaam|abhi|pahly|pehle|baad|sath|saath|mera|meri|apna|apni|hamara|hm|hum|chalen|bhejen|chalao|dikhao|sunao|samajh|mushkil|aasan|tez|behtar|shukriya|meherbani|zaroor|bilkul|wese|lekin|magar|kionkih|kyunki|taake|takih|waghera|hona|hoga|hogi|rha|rhi|rhe|gya|gyi|gye|dia|di|diye|lia|li|liye|skta|skti|skte|chuka|chuki|mazeed|dono|koi|bhi|sirf)\b/i;

const MAX_BODY_BYTES = 140000;
const MAX_MESSAGES = 40;
const MAX_MSG_CHARS = 32000;

// In-isolate sliding-window rate limiter & per-model circuit breaker
const RATE_BUCKETS = new Map();
const MODEL_HEALTH = new Map();

function getModelStats(cfModel) {
  if (!MODEL_HEALTH.has(cfModel)) {
    MODEL_HEALTH.set(cfModel, {
      successes: 0,
      failures: 0,
      consecutiveFailures: 0,
      openUntil: 0,
      lastError: "",
      lastLatencyMs: 0,
      avgLatencyMs: 0,
    });
  }
  return MODEL_HEALTH.get(cfModel);
}

function recordModelSuccess(cfModel, latencyMs) {
  const s = getModelStats(cfModel);
  s.successes += 1;
  s.consecutiveFailures = 0;
  s.openUntil = 0;
  s.lastError = "";
  s.lastLatencyMs = latencyMs;
  s.avgLatencyMs = s.avgLatencyMs === 0 ? latencyMs : Math.round(s.avgLatencyMs * 0.7 + latencyMs * 0.3);
}

function recordModelFailure(cfModel, errMsg) {
  const s = getModelStats(cfModel);
  s.failures += 1;
  s.consecutiveFailures += 1;
  s.lastError = String(errMsg || "unknown error").slice(0, 180);
  if (s.consecutiveFailures >= 3) {
    s.openUntil = Date.now() + 60000; // 60s circuit cooldown
  }
}

function isCircuitOpen(cfModel) {
  const s = getModelStats(cfModel);
  if (s.openUntil && Date.now() < s.openUntil) return true;
  if (s.openUntil && Date.now() >= s.openUntil) {
    s.openUntil = 0;
    s.consecutiveFailures = 0;
  }
  return false;
}

function buildCorsHeaders(request, env) {
  const allowedRaw = (env?.ALLOWED_ORIGINS || "").trim();
  const reqOrigin = request.headers.get("Origin") || "";
  let allowOrigin = "*";
  if (allowedRaw && allowedRaw !== "*") {
    const allowedList = allowedRaw.split(",").map((s) => s.trim()).filter(Boolean);
    if (reqOrigin && allowedList.includes(reqOrigin)) {
      allowOrigin = reqOrigin;
    } else if (allowedList.length > 0) {
      allowOrigin = allowedList[0];
    }
  }
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key, X-Request-Id",
    "Access-Control-Expose-Headers": "X-Request-Id, X-ARIA-Model, X-ARIA-Intent, X-RateLimit-Limit, X-RateLimit-Remaining",
    "Vary": "Origin",
  };
}

function checkRateLimit(request, env) {
  const limitPerMin = Math.max(10, Math.min(600, Number(env?.RATE_LIMIT_PER_MIN || 60)));
  const ip = request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For") || "anon";
  const now = Date.now();
  const bucket = RATE_BUCKETS.get(ip) || [];
  const fresh = bucket.filter((ts) => now - ts < 60000);
  if (fresh.length >= limitPerMin) {
    RATE_BUCKETS.set(ip, fresh);
    return { allowed: false, limit: limitPerMin, remaining: 0 };
  }
  fresh.push(now);
  if (RATE_BUCKETS.size > 2000) RATE_BUCKETS.clear();
  RATE_BUCKETS.set(ip, fresh);
  return { allowed: true, limit: limitPerMin, remaining: Math.max(0, limitPerMin - fresh.length) };
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function jsonResponse(data, status = 200, extraHeaders = {}, corsHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...corsHeaders,
      ...extraHeaders,
    },
  });
}

function errorResponse(message, type, status, reqId, corsHeaders, extraHeaders = {}) {
  return jsonResponse(
    {
      error: {
        message,
        type,
        code: status,
        request_id: reqId,
      },
    },
    status,
    { "X-Request-Id": reqId, ...extraHeaders },
    corsHeaders
  );
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) {
    // Still perform dummy work to avoid short-circuit timing
    let diff = 1;
    for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i % Math.max(1, bb.length)];
    return false && diff === 0;
  }
  let diff = 0;
  for (let i = 0; i < ab.length; i++) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

function isAuthorized(request, env) {
  const expected = (env?.ARIA_API_KEY || "").trim();
  const requireAuth = String(env?.REQUIRE_AUTH || "").toLowerCase() === "true";
  if (!expected) {
    return !requireAuth;
  }
  const auth = request.headers.get("Authorization") || "";
  const xKey = request.headers.get("x-api-key") || "";
  const bearer = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  if (bearer && timingSafeEqualStr(bearer, expected)) return true;
  if (xKey && timingSafeEqualStr(xKey.trim(), expected)) return true;
  return false;
}

function normalizeMessages(messages) {
  if (!Array.isArray(messages)) return [];
  const cleaned = messages
    .slice(-MAX_MESSAGES)
    .filter((m) => m && typeof m === "object")
    .map((m) => ({
      role: ["system", "user", "assistant"].includes(m.role) ? m.role : "user",
      content: (
        typeof m.content === "string"
          ? m.content
          : Array.isArray(m.content)
          ? m.content.map((p) => (typeof p === "string" ? p : p?.text || "")).join("\n")
          : String(m.content ?? "")
      ).slice(0, MAX_MSG_CHARS),
    }))
    .filter((m) => m.content.trim().length > 0);

  if (cleaned.length <= 13) return cleaned;
  const firstSys = cleaned[0]?.role === "system" ? [cleaned[0]] : [];
  const tail = cleaned.slice(-12).filter((m, i) => !(i === 0 && firstSys.length && m === firstSys[0]));
  return [...firstSys, ...tail];
}

function classifyIntent(messages, explicitTaskType = "") {
  const lastUserMsg = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  const hint = String(explicitTaskType || "").trim().toLowerCase();

  const isUrduScript = URDU_SCRIPT_REGEX.test(lastUserMsg);
  const isRomanUrdu = !isUrduScript && ROMAN_URDU_REGEX.test(lastUserMsg);
  const isCoding = hint === "coding" || CODING_REGEX.test(lastUserMsg);
  const isVideoContent = hint === "video_script" || hint === "content_creation" || VIDEO_CONTENT_REGEX.test(lastUserMsg);
  const isResearch = hint === "research" || RESEARCH_REGEX.test(lastUserMsg);
  const isComplex =
    hint === "complex_reasoning" ||
    hint === "reasoning" ||
    REASONING_REGEX.test(lastUserMsg) ||
    lastUserMsg.length > 480;

  const isStrictCoding = /```|\b(?:python|javascript|typescript|php|laravel|livewire|html|css|sql|bash|powershell|react|node|api|endpoint|function|class|def |import |const |async |debug|refactor|bug|error|traceback|syntax|regex|git|docker|json|code|coding|streamlit|cloudflare|wrangler)\b/i.test(lastUserMsg);
  let intent = "general_fast";
  if (hint === "coding" || isStrictCoding) intent = "coding";
  else if (isVideoContent) intent = "video_script";
  else if (isCoding) intent = "coding";
  else if (isUrduScript) intent = "urdu_script";
  else if (isRomanUrdu) intent = "roman_urdu";
  else if (isResearch) intent = "research";
  else if (isComplex) intent = "complex_reasoning";

  return { intent, isCoding, isUrduScript, isRomanUrdu, isComplex, isVideoContent, isResearch };
}

function getTimeoutForModel(cfModel, isCoding, isComplex) {
  for (const [alias, id] of Object.entries(MODEL_ALIASES)) {
    if (id === cfModel && MODEL_METADATA[alias]) {
      return MODEL_METADATA[alias].timeoutMs;
    }
  }
  if (isCoding || isComplex) return 45000;
  return 30000;
}

function selectModelCandidates(requested, messages, env, explicitTaskType = "") {
  const fastModel = env?.FAST_MODEL || MODEL_ALIASES["llama-3.1-8b"];
  const gemmaModel = MODEL_ALIASES["gemma-3-12b"];
  const scoutModel = MODEL_ALIASES["llama-4-scout-17b"];
  const mistralModel = MODEL_ALIASES["mistral-small-24b"];
  const codingModel = env?.CODING_MODEL || MODEL_ALIASES["qwen-2.5-coder-32b"];
  const reasoningModel = env?.REASONING_MODEL || MODEL_ALIASES["qwq-32b"];
  const romanModel = env?.ROMAN_URDU_MODEL || MODEL_ALIASES["qwen-2.5-72b"];
  const flagshipFast = env?.FALLBACK_MODEL || MODEL_ALIASES["llama-3.3-70b"];

  const cls = classifyIntent(messages, explicitTaskType);
  const cleanReq = typeof requested === "string" ? requested.trim() : "";

  let rawCandidates;
  if (cleanReq && cleanReq !== "auto" && cleanReq !== "default") {
    const explicit =
      cleanReq.startsWith("@cf/") || cleanReq.startsWith("@hf/")
        ? cleanReq
        : MODEL_ALIASES[cleanReq.toLowerCase()] || flagshipFast;
    rawCandidates = [explicit, flagshipFast, scoutModel, fastModel];
  } else {
    switch (cls.intent) {
      case "coding":
        rawCandidates = [codingModel, romanModel, flagshipFast, scoutModel];
        break;
      case "urdu_script":
      case "roman_urdu":
        rawCandidates = [romanModel, flagshipFast, scoutModel, fastModel];
        break;
      case "complex_reasoning":
        rawCandidates = [flagshipFast, reasoningModel, romanModel, scoutModel];
        break;
      case "video_script":
      case "research":
        rawCandidates = [flagshipFast, romanModel, mistralModel, scoutModel];
        break;
      case "general_fast":
      default:
        // Fast model first for ordinary requests instead of blindly invoking 72B
        rawCandidates = [fastModel, gemmaModel, scoutModel, flagshipFast];
        break;
    }
  }

  const deduped = [...new Set(rawCandidates.filter(Boolean))];
  const healthy = deduped.filter((m) => !isCircuitOpen(m));
  return {
    ...cls,
    candidates: healthy.length > 0 ? healthy : deduped,
  };
}

function enhanceMessages(messages, cls) {
  const hasSystem = messages.some((m) => m.role === "system");
  const guidance = [
    cls.isRomanUrdu
      ? "PAKISTANI ROMAN URDU RULE: Reply naturally in clear, polite Pakistani Roman Urdu using Latin letters ONLY ('theek', 'samajh', 'madad', 'zaroor', 'behtar', 'shukriya'). Never use Hindi/Sanskrit words or switch to Devanagari/Urdu script unless asked."
      : "",
    cls.isUrduScript
      ? "URDU SCRIPT RULE: Reply in clean, natural Pakistani Urdu script (اردو) with proper grammar."
      : "",
    cls.isCoding
      ? "CODING RULE: Provide complete, clean, production-grade code with zero placeholders or truncation."
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  if (!guidance) return messages;
  if (hasSystem) {
    return messages.map((m, idx) =>
      idx === 0 && m.role === "system" ? { ...m, content: `${m.content}\n\n${guidance}` } : m
    );
  }
  return [{ role: "system", content: guidance }, ...messages];
}

function extractReplyText(aiResult) {
  if (!aiResult) return "";
  let txt = "";
  if (typeof aiResult === "string") txt = aiResult;
  else if (typeof aiResult.response === "string") txt = aiResult.response;
  else if (Array.isArray(aiResult.choices) && aiResult.choices[0]?.message?.content) {
    txt = String(aiResult.choices[0].message.content);
  } else if (typeof aiResult.result?.response === "string") {
    txt = aiResult.result.response;
  } else {
    txt = JSON.stringify(aiResult);
  }
  return txt.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

function runWithTimeout(promise, ms) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`Model timed out after ${ms}ms`)), ms);
    }),
  ]);
}

export default {
  async fetch(request, env) {
    const reqId = request.headers.get("X-Request-Id") || (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID().slice(0, 12) : Math.random().toString(36).slice(2, 14));
    const corsHeaders = buildCorsHeaders(request, env);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { ...corsHeaders, "X-Request-Id": reqId } });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    // Lightweight liveness endpoint
    if (request.method === "GET" && (path === "/" || path === "/health")) {
      const modelHealthSummary = {};
      for (const [alias, cfId] of Object.entries(MODEL_ALIASES)) {
        const s = getModelStats(cfId);
        modelHealthSummary[alias] = {
          model: cfId,
          circuit: isCircuitOpen(cfId) ? "open" : "closed",
          successes: s.successes,
          failures: s.failures,
          avg_latency_ms: s.avgLatencyMs,
        };
      }
      return jsonResponse(
        {
          ok: true,
          service: SERVICE_NAME,
          version: SERVICE_VERSION,
          ai_binding_configured: Boolean(env?.AI),
          auth_enabled: Boolean((env?.ARIA_API_KEY || "").trim()),
          routing: {
            general_fast: env?.FAST_MODEL || MODEL_ALIASES["llama-3.1-8b"],
            urdu_and_chat: env?.ROMAN_URDU_MODEL || MODEL_ALIASES["qwen-2.5-72b"],
            coding: env?.CODING_MODEL || MODEL_ALIASES["qwen-2.5-coder-32b"],
            reasoning: env?.REASONING_MODEL || MODEL_ALIASES["qwq-32b"],
            flagship_fallback: env?.FALLBACK_MODEL || MODEL_ALIASES["llama-3.3-70b"],
          },
          models_health: modelHealthSummary,
          endpoints: ["/health", "/health/models", "/v1/models", "/v1/chat/completions", "/api/chat"],
        },
        200,
        { "Cache-Control": "no-store", "X-Request-Id": reqId },
        corsHeaders
      );
    }

    if (!isAuthorized(request, env)) {
      return errorResponse("Unauthorized: Invalid or missing API key.", "auth_error", 401, reqId, corsHeaders);
    }

    // Authenticated model availability & optional live probe endpoint
    if (request.method === "GET" && path === "/health/models") {
      const doProbe = url.searchParams.get("probe") === "true";
      const report = [];
      for (const [alias, cfId] of Object.entries(MODEL_ALIASES)) {
        const stats = getModelStats(cfId);
        let probeResult = null;
        if (doProbe && env?.AI && alias === "llama-3.1-8b") {
          const t0 = Date.now();
          try {
            await runWithTimeout(
              env.AI.run(cfId, { messages: [{ role: "user", content: "hi" }], max_tokens: 4 }),
              8000
            );
            const dt = Date.now() - t0;
            recordModelSuccess(cfId, dt);
            probeResult = { ok: true, latency_ms: dt };
          } catch (e) {
            recordModelFailure(cfId, e?.message || String(e));
            probeResult = { ok: false, error: e?.message || String(e) };
          }
        }
        report.push({
          alias,
          cf_model: cfId,
          tier: MODEL_METADATA[alias]?.tier || "standard",
          strengths: MODEL_METADATA[alias]?.strengths || [],
          circuit: isCircuitOpen(cfId) ? "open" : "closed",
          stats: { ...stats },
          probe: probeResult,
        });
      }
      return jsonResponse({ ok: true, request_id: reqId, models: report }, 200, { "X-Request-Id": reqId }, corsHeaders);
    }

    if (request.method === "GET" && path === "/v1/models") {
      const models = [
        {
          id: "auto",
          object: "model",
          owned_by: "aria-multi-router",
          cf_model: "auto (Intent-Routed: Fast 8B / Coder 32B / Reasoning 32B / Flagship 70B-72B)",
        },
        ...Object.entries(MODEL_ALIASES).map(([alias, cfId]) => ({
          id: alias,
          object: "model",
          owned_by: "cloudflare-workers-ai",
          cf_model: cfId,
          tier: MODEL_METADATA[alias]?.tier || "standard",
          strengths: MODEL_METADATA[alias]?.strengths || [],
          circuit: isCircuitOpen(cfId) ? "open" : "closed",
        })),
      ];
      return jsonResponse(
        { object: "list", data: models },
        200,
        { "Cache-Control": "public, max-age=60", "X-Request-Id": reqId },
        corsHeaders
      );
    }

    if (request.method === "POST" && (path === "/v1/chat/completions" || path === "/api/chat")) {
      const rl = checkRateLimit(request, env);
      const rlHeaders = {
        "X-RateLimit-Limit": String(rl.limit),
        "X-RateLimit-Remaining": String(rl.remaining),
      };
      if (!rl.allowed) {
        return errorResponse(
          "Rate limit exceeded. Please retry shortly.",
          "rate_limit",
          429,
          reqId,
          corsHeaders,
          { ...rlHeaders, "Retry-After": "5" }
        );
      }

      const contentLen = Number(request.headers.get("Content-Length") || 0);
      if (contentLen > MAX_BODY_BYTES) {
        return errorResponse(
          `Request payload too large (max ${Math.round(MAX_BODY_BYTES / 1000)}KB).`,
          "payload_too_large",
          413,
          reqId,
          corsHeaders,
          rlHeaders
        );
      }

      if (!env?.AI) {
        return errorResponse(
          "Workers AI binding 'AI' is not configured in wrangler.toml.",
          "server_error",
          500,
          reqId,
          corsHeaders,
          rlHeaders
        );
      }

      let rawBodyText = "";
      try {
        rawBodyText = await request.text();
      } catch {
        return errorResponse("Failed to read request body.", "invalid_request_error", 400, reqId, corsHeaders, rlHeaders);
      }
      if (new TextEncoder().encode(rawBodyText).length > MAX_BODY_BYTES) {
        return errorResponse(
          `Request payload too large (max ${Math.round(MAX_BODY_BYTES / 1000)}KB).`,
          "payload_too_large",
          413,
          reqId,
          corsHeaders,
          rlHeaders
        );
      }

      let body;
      try {
        body = JSON.parse(rawBodyText);
      } catch {
        return errorResponse("Invalid JSON request body.", "invalid_request_error", 400, reqId, corsHeaders, rlHeaders);
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return errorResponse("JSON body must be an object.", "invalid_request_error", 400, reqId, corsHeaders, rlHeaders);
      }

      let messages = normalizeMessages(body.messages);
      if (messages.length === 0 && body.prompt) {
        if (body.system) messages.push({ role: "system", content: String(body.system).slice(0, MAX_MSG_CHARS) });
        messages.push({ role: "user", content: String(body.prompt).slice(0, MAX_MSG_CHARS) });
      }
      if (messages.length === 0) {
        return errorResponse("No valid messages or prompt provided.", "invalid_request_error", 400, reqId, corsHeaders, rlHeaders);
      }

      const routing = selectModelCandidates(body.model, messages, env, body.task_type || body.intent || "");
      const finalMessages = enhanceMessages(messages, routing);

      const temperature =
        typeof body.temperature === "number" && Number.isFinite(body.temperature)
          ? Math.max(0, Math.min(2, body.temperature))
          : routing.isCoding
          ? 0.2
          : 0.35;

      const defaultMaxTokens = routing.isCoding || routing.isComplex ? 4096 : routing.intent === "general_fast" ? 1024 : 2048;
      const max_tokens =
        typeof body.max_tokens === "number" && Number.isFinite(body.max_tokens)
          ? Math.min(8192, Math.max(64, Math.floor(body.max_tokens)))
          : defaultMaxTokens;

      let lastErr = null;
      for (let idx = 0; idx < routing.candidates.length; idx++) {
        const cfModel = routing.candidates[idx];
        const timeoutMs = getTimeoutForModel(cfModel, routing.isCoding, routing.isComplex);
        const t0 = Date.now();
        try {
          if (body.stream) {
            const streamRes = await runWithTimeout(
              env.AI.run(cfModel, {
                messages: finalMessages,
                temperature,
                max_tokens,
                stream: true,
              }),
              timeoutMs
            );
            recordModelSuccess(cfModel, Date.now() - t0);
            return new Response(streamRes, {
              headers: {
                "Content-Type": "text/event-stream; charset=utf-8",
                "Cache-Control": "no-cache",
                "X-Request-Id": reqId,
                "X-ARIA-Model": cfModel,
                "X-ARIA-Intent": routing.intent,
                ...rlHeaders,
                ...corsHeaders,
              },
            });
          }

          const aiResult = await runWithTimeout(
            env.AI.run(cfModel, {
              messages: finalMessages,
              temperature,
              max_tokens,
            }),
            timeoutMs
          );
          const replyText = extractReplyText(aiResult);
          if (!replyText) {
            recordModelFailure(cfModel, "Empty response");
            continue;
          }
          recordModelSuccess(cfModel, Date.now() - t0);

          const respHeaders = {
            "X-Request-Id": reqId,
            "X-ARIA-Model": cfModel,
            "X-ARIA-Intent": routing.intent,
            ...rlHeaders,
          };

          if (path === "/api/chat") {
            return jsonResponse(
              {
                ok: true,
                request_id: reqId,
                model: cfModel,
                routed_as: routing.intent,
                reply: replyText,
              },
              200,
              respHeaders,
              corsHeaders
            );
          }

          return jsonResponse(
            {
              id: `chatcmpl-${reqId}`,
              object: "chat.completion",
              created: Math.floor(Date.now() / 1000),
              model: cfModel,
              routed_as: routing.intent,
              choices: [
                {
                  index: 0,
                  message: { role: "assistant", content: replyText },
                  finish_reason: "stop",
                },
              ],
              usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
            },
            200,
            respHeaders,
            corsHeaders
          );
        } catch (err) {
          lastErr = err;
          recordModelFailure(cfModel, err?.message || String(err));
          if (idx < routing.candidates.length - 1) {
            // Exponential backoff with jitter before failing over to next model
            const backoffMs = Math.min(1200, 150 * Math.pow(2, idx)) + Math.floor(Math.random() * 120);
            await sleep(backoffMs);
          }
        }
      }

      return errorResponse(
        `All Workers AI models failed: ${lastErr?.message || String(lastErr)}`,
        "upstream_error",
        502,
        reqId,
        corsHeaders,
        rlHeaders
      );
    }

    return errorResponse(`Not found: ${request.method} ${path}`, "not_found", 404, reqId, corsHeaders);
  },
};

export {
  classifyIntent,
  selectModelCandidates,
  normalizeMessages,
  timingSafeEqualStr,
  MODEL_ALIASES,
};
