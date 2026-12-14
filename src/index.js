/**
 * ARIA 7.0 PRO MAX — Production Multi-Brain Cloudflare Workers AI API
 *
 * Features:
 * - Verified Cloudflare Workers AI model registry
 * - Intent-aware routing: ordinary_fast, coding, reasoning, research, video_scripting, roman_urdu, urdu_script, general
 * - Neuron-efficient fast model selection for simple queries + stronger models for complex tasks
 * - Automatic failover + exponential backoff on transient errors (stops cleanly on 4006 quota)
 * - Constant-time API key auth, configurable CORS, payload & message bounds, per-IP rate limiting
 * - SSE streaming, Request-ID tracing, and structured JSON error responses
 */

const MODEL_ALIASES = {
  "llama-3.1-8b": "@cf/meta/llama-3.1-8b-instruct-fast",
  "llama-4-scout-17b": "@cf/meta/llama-4-scout-17b-16e-instruct",
  "qwen3-30b": "@cf/qwen/qwen3-30b-a3b-fp8",
  "llama-3.3-70b": "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "qwen-2.5-coder-32b": "@cf/qwen/qwen2.5-coder-32b-instruct",
  "qwq-32b": "@cf/qwen/qwq-32b",
  "mistral-small-24b": "@cf/mistralai/mistral-small-3.1-24b-instruct",
  // Backward-compatible aliases
  "qwen-2.5-72b": "@cf/qwen/qwen2.5-72b-instruct",
  "deepseek-r1-32b": "@cf/deepseek-ai/deepseek-r1-distill-qwen-32b",
  "gemma-3-12b": "@cf/google/gemma-3-12b-it",
};

const CODING_REGEX =
  /```|(?:\b(?:python|javascript|typescript|php|laravel|livewire|html|css|sql|bash|powershell|react|node|api|endpoint|function|class|def |import |const |async |debug|refactor|bug|error|traceback|syntax|regex|ffmpeg|git|docker|json|script|code|coding|website|cart|responsive)\b)/i;

const REASONING_REGEX =
  /\b(?:architect|architecture|algorithm|optimize|optimization|tradeoff|proof|derive|complexity|audit|security|vulnerability|strategy|system design|math|equation|step[- ]by[- ]step)\b/i;

const RESEARCH_REGEX =
  /\b(?:research|deep dive|market|trends|statistics|benchmark|report|whitepaper|sources|citations|explain in detail|analyze|analysis|compare)\b/i;

const VIDEO_SCRIPT_REGEX =
  /\b(?:storyboard|scene|narration|voiceover|caption|subtitle|reel|shorts|youtube script|video script|hook|cta)\b/i;

const URDU_SCRIPT_REGEX = /[\u0600-\u06FF]/;

const ROMAN_URDU_REGEX =
  /\b(?:kya|kia|kaise|kasy|kaisi|hai|hy|hain|hn|ho|hoon|main|ma|mein|me|tum|aap|ap|kar|kr|karo|kro|kren|karna|krna|krta|krti|bnani|banani|banao|bana|bnayen|nahi|ni|nhi|theek|thik|acha|accha|bhai|yaar|boss|samjhao|batao|btayen|likho|likhen|chahiye|chahie|masla|kaam|abhi|pahly|pehle|baad|sath|saath|mera|meri|apna|apni|hamara|hm|hum|chalen|bhejen|chalao|dikhao|sunao|samajh|mushkil|aasan|tez|behtar|shukriya|meherbani|zaroor|bilkul|wese|lekin|magar|kionkih|kyunki|taake|takih|waghera|hona|hoga|hogi|rha|rhi|rhe|gya|gyi|gye|dia|di|diye|lia|li|liye|skta|skti|skte|chuka|chuki|mazeed|dono|koi|bhi|sirf|just)\b/i;

const RATE_BUCKETS = new Map();
const MAX_PAYLOAD_BYTES = 140000;

function buildCorsHeaders(request, env) {
  const rawAllowed = String(env.ALLOWED_ORIGINS || "*").trim();
  const origin = request.headers.get("Origin") || "";
  let allowOrigin = "*";
  if (rawAllowed !== "*") {
    const allowedList = rawAllowed.split(",").map((s) => s.trim()).filter(Boolean);
    allowOrigin = allowedList.includes(origin) ? origin : (allowedList[0] || "*");
  }
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key, X-Request-Id",
    "Vary": "Origin",
  };
}

function jsonResponse(request, env, data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...buildCorsHeaders(request, env),
      ...extraHeaders,
    },
  });
}

function errorResponse(request, env, status, message, type, code, reqId, extraHeaders = {}) {
  return jsonResponse(
    request,
    env,
    {
      error: {
        message,
        type,
        code,
        request_id: reqId,
      },
    },
    status,
    { "X-Request-Id": reqId, ...extraHeaders }
  );
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function isAuthorized(request, env) {
  const expected = (env.ARIA_API_KEY || "").trim();
  if (!expected) return true;
  const auth = request.headers.get("Authorization") || "";
  const xKey = request.headers.get("x-api-key") || "";
  const bearer = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  const provided = bearer || xKey.trim();
  if (!provided) return false;
  return timingSafeEqual(provided, expected);
}

function checkRateLimit(request, env) {
  const limitPerMin = Math.max(10, Math.min(300, Number(env.RATE_LIMIT_PER_MIN || 60)));
  const ip = request.headers.get("CF-Connecting-IP") || "anon";
  const now = Date.now();
  const bucket = RATE_BUCKETS.get(ip) || [];
  const fresh = bucket.filter((ts) => now - ts < 60000);
  if (fresh.length >= limitPerMin) {
    RATE_BUCKETS.set(ip, fresh);
    return false;
  }
  fresh.push(now);
  if (RATE_BUCKETS.size > 2000) RATE_BUCKETS.clear();
  RATE_BUCKETS.set(ip, fresh);
  return true;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function normalizeMessages(messages) {
  if (!Array.isArray(messages)) return [];
  const cleaned = messages
    .filter((m) => m && typeof m === "object")
    .map((m) => ({
      role: ["system", "user", "assistant"].includes(m.role) ? m.role : "user",
      content:
        typeof m.content === "string"
          ? m.content
          : Array.isArray(m.content)
          ? m.content.map((p) => (typeof p === "string" ? p : p?.text || "")).join("\n")
          : String(m.content ?? ""),
    }))
    .filter((m) => m.content.trim().length > 0);

  if (cleaned.length <= 16) return cleaned;
  const firstSys = cleaned[0]?.role === "system" ? [cleaned[0]] : [];
  const tail = cleaned.slice(-14).filter((m, i) => !(i === 0 && firstSys.length && m === firstSys[0]));
  return [...firstSys, ...tail];
}

function classifyIntentAndSelectModels(requested, messages, env) {
  const fastModel = env.FAST_MODEL || MODEL_ALIASES["llama-3.1-8b"];
  const urduModel = env.ROMAN_URDU_MODEL || MODEL_ALIASES["qwen3-30b"];
  const strongChatModel = env.STRONG_CHAT_MODEL || MODEL_ALIASES["llama-3.3-70b"];
  const codingModel = env.CODING_MODEL || MODEL_ALIASES["qwen-2.5-coder-32b"];
  const reasoningModel = env.REASONING_MODEL || MODEL_ALIASES["qwq-32b"];
  const scoutModel = env.FALLBACK_MODEL || MODEL_ALIASES["llama-4-scout-17b"];

  const lastUserMsg = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  const wordCount = lastUserMsg.trim().split(/\s+/).filter(Boolean).length;

  const isCoding = CODING_REGEX.test(lastUserMsg);
  const isReasoning = REASONING_REGEX.test(lastUserMsg);
  const isResearch = RESEARCH_REGEX.test(lastUserMsg);
  const isVideoScript = VIDEO_SCRIPT_REGEX.test(lastUserMsg);
  const isUrduScript = URDU_SCRIPT_REGEX.test(lastUserMsg);
  const isRomanUrdu = !isUrduScript && ROMAN_URDU_REGEX.test(lastUserMsg);

  let intent = "general";
  if (isCoding) intent = "coding";
  else if (isVideoScript) intent = "video_scripting";
  else if (isReasoning) intent = "reasoning";
  else if (isResearch) intent = "research";
  else if (isUrduScript) intent = "urdu_script";
  else if (isRomanUrdu) intent = "roman_urdu";
  else if (wordCount <= 12) intent = "ordinary_fast";

  const cleanReq = typeof requested === "string" ? requested.trim() : "";
  if (cleanReq && cleanReq !== "auto" && cleanReq !== "default") {
    const explicit =
      cleanReq.startsWith("@cf/") || cleanReq.startsWith("@hf/")
        ? cleanReq
        : MODEL_ALIASES[cleanReq.toLowerCase()] || urduModel;
    return {
      intent,
      isCoding,
      isUrduScript,
      isRomanUrdu,
      candidates: [...new Set([explicit, strongChatModel, scoutModel, fastModel])],
    };
  }

  let candidates;
  if (intent === "coding") {
    candidates = [codingModel, strongChatModel, urduModel, scoutModel];
  } else if (intent === "reasoning") {
    candidates = [urduModel, strongChatModel, reasoningModel, scoutModel];
  } else if (intent === "research") {
    candidates = [strongChatModel, urduModel, scoutModel, fastModel];
  } else if (intent === "video_scripting" || intent === "urdu_script" || intent === "roman_urdu") {
    candidates = [urduModel, strongChatModel, scoutModel, fastModel];
  } else if (intent === "ordinary_fast") {
    // Neuron-saving fast path for short greetings and simple questions
    candidates = [fastModel, scoutModel, urduModel];
  } else {
    candidates = [scoutModel, urduModel, strongChatModel, fastModel];
  }

  return {
    intent,
    isCoding,
    isUrduScript,
    isRomanUrdu,
    candidates: [...new Set(candidates)],
  };
}

function enhanceMessages(messages, isCoding, isUrduScript, isRomanUrdu) {
  const hasSystem = messages.some((m) => m.role === "system");
  const guidance = [
    isRomanUrdu
      ? "PAKISTANI ROMAN URDU RULE: Reply naturally in clear, polite Pakistani Roman Urdu using Latin letters ONLY ('theek', 'samajh', 'madad', 'zaroor', 'behtar'). Never use Hindi/Sanskrit words or switch to Devanagari/Arabic script unless requested."
      : "",
    isUrduScript
      ? "URDU SCRIPT RULE: Reply in clean, natural Pakistani Urdu script (اردو) with proper grammar."
      : "",
    isCoding
      ? "CODING RULE: Provide complete, clean, production-grade code without placeholders."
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
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`Model timed out after ${ms}ms`)), ms)),
  ]);
}

function isQuotaError(err) {
  const msg = String(err?.message || err || "");
  return msg.includes("4006") || msg.toLowerCase().includes("daily free allocation") || msg.toLowerCase().includes("neurons");
}

export default {
  async fetch(request, env) {
    const reqId = request.headers.get("X-Request-Id") || crypto.randomUUID().slice(0, 12);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: buildCorsHeaders(request, env) });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (request.method === "GET" && (path === "/" || path === "/health")) {
      return jsonResponse(
        request,
        env,
        {
          ok: true,
          version: "7.0-pro-max",
          service: "ARIA 7.0 PRO MAX — Multi-Brain Cloudflare AI API",
          ai_binding: Boolean(env.AI),
          auth_enabled: Boolean((env.ARIA_API_KEY || "").trim()),
          routing: {
            ordinary_fast: env.FAST_MODEL || MODEL_ALIASES["llama-3.1-8b"],
            urdu_and_reasoning: env.ROMAN_URDU_MODEL || MODEL_ALIASES["qwen3-30b"],
            coding: env.CODING_MODEL || MODEL_ALIASES["qwen-2.5-coder-32b"],
            strong_chat: env.STRONG_CHAT_MODEL || MODEL_ALIASES["llama-3.3-70b"],
            fallback: env.FALLBACK_MODEL || MODEL_ALIASES["llama-4-scout-17b"],
          },
          endpoints: ["/health", "/v1/models", "/v1/chat/completions", "/api/chat"],
        },
        200,
        { "Cache-Control": "public, max-age=120", "X-Request-Id": reqId }
      );
    }

    if (!isAuthorized(request, env)) {
      return errorResponse(request, env, 401, "Unauthorized: Invalid or missing API key.", "auth_error", "unauthorized", reqId);
    }

    if (request.method === "GET" && path === "/v1/models") {
      const models = [
        { id: "auto", object: "model", owned_by: "aria-7.0-router", cf_model: "auto (Intent-Routed Multi-Brain)" },
        ...Object.entries(MODEL_ALIASES).map(([alias, cfId]) => ({
          id: alias,
          object: "model",
          owned_by: "cloudflare-workers-ai",
          cf_model: cfId,
        })),
      ];
      return jsonResponse(
        request,
        env,
        { object: "list", data: models },
        200,
        { "Cache-Control": "public, max-age=300", "X-Request-Id": reqId }
      );
    }

    if (request.method === "POST" && (path === "/v1/chat/completions" || path === "/api/chat")) {
      if (!env.AI) {
        return errorResponse(request, env, 500, "Workers AI binding 'AI' is not configured.", "server_error", "missing_ai_binding", reqId);
      }

      if (!checkRateLimit(request, env)) {
        return errorResponse(request, env, 429, "Rate limit exceeded. Retry shortly.", "rate_limit_error", "rate_limited", reqId, {
          "Retry-After": "5",
        });
      }

      const contentLen = Number(request.headers.get("Content-Length") || 0);
      if (contentLen > MAX_PAYLOAD_BYTES) {
        return errorResponse(request, env, 413, "Request payload exceeds 140KB limit.", "invalid_request_error", "payload_too_large", reqId);
      }

      let rawText;
      let body;
      try {
        rawText = await request.text();
        if (rawText.length > MAX_PAYLOAD_BYTES) {
          return errorResponse(request, env, 413, "Request payload exceeds 140KB limit.", "invalid_request_error", "payload_too_large", reqId);
        }
        body = JSON.parse(rawText);
      } catch {
        return errorResponse(request, env, 400, "Invalid JSON request body.", "invalid_request_error", "invalid_json", reqId);
      }

      let messages = normalizeMessages(body.messages);
      if (messages.length === 0 && body.prompt) {
        if (body.system) messages.push({ role: "system", content: String(body.system) });
        messages.push({ role: "user", content: String(body.prompt) });
      }
      if (messages.length === 0) {
        return errorResponse(request, env, 400, "No messages or prompt provided.", "invalid_request_error", "missing_messages", reqId);
      }

      const { intent, isCoding, isUrduScript, isRomanUrdu, candidates } = classifyIntentAndSelectModels(
        body.model,
        messages,
        env
      );
      const finalMessages = enhanceMessages(messages, isCoding, isUrduScript, isRomanUrdu);
      const temperature =
        typeof body.temperature === "number" ? Math.max(0, Math.min(1.5, body.temperature)) : isCoding ? 0.2 : 0.35;
      const max_tokens =
        typeof body.max_tokens === "number"
          ? Math.min(8192, Math.max(64, body.max_tokens))
          : isCoding
          ? 4096
          : 1536;
      const perModelTimeoutMs = isCoding ? 55000 : 32000;

      let lastErr = null;
      for (let idx = 0; idx < candidates.length; idx++) {
        const cfModel = candidates[idx];
        try {
          if (body.stream) {
            const streamRes = await env.AI.run(cfModel, {
              messages: finalMessages,
              temperature,
              max_tokens,
              stream: true,
            });
            return new Response(streamRes, {
              headers: {
                "Content-Type": "text/event-stream",
                "X-Request-Id": reqId,
                "X-Model-Used": cfModel,
                "X-Intent-Routed": intent,
                ...buildCorsHeaders(request, env),
              },
            });
          }

          const aiResult = await runWithTimeout(
            env.AI.run(cfModel, {
              messages: finalMessages,
              temperature,
              max_tokens,
            }),
            perModelTimeoutMs
          );
          const replyText = extractReplyText(aiResult);
          if (!replyText) continue;

          const extraHeaders = {
            "X-Request-Id": reqId,
            "X-Model-Used": cfModel,
            "X-Intent-Routed": intent,
          };

          if (path === "/api/chat") {
            return jsonResponse(
              request,
              env,
              {
                ok: true,
                model: cfModel,
                routed_as: intent,
                request_id: reqId,
                reply: replyText,
              },
              200,
              extraHeaders
            );
          }

          return jsonResponse(
            request,
            env,
            {
              id: `chatcmpl-${reqId}`,
              object: "chat.completion",
              created: Math.floor(Date.now() / 1000),
              model: cfModel,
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
            extraHeaders
          );
        } catch (err) {
          lastErr = err;
          if (isQuotaError(err)) {
            return errorResponse(
              request,
              env,
              429,
              `Cloudflare Workers AI daily neuron limit reached: ${err?.message || String(err)}`,
              "quota_error",
              "neuron_quota_exceeded",
              reqId
            );
          }
          if (idx < candidates.length - 1) {
            const backoff = Math.min(1500, 180 * Math.pow(2, idx) + Math.floor(Math.random() * 150));
            await sleep(backoff);
          }
        }
      }

      return errorResponse(
        request,
        env,
        502,
        `All Workers AI models failed: ${lastErr?.message || String(lastErr)}`,
        "server_error",
        "upstream_models_failed",
        reqId
      );
    }

    return errorResponse(request, env, 404, `Not found: ${request.method} ${path}`, "not_found_error", "route_not_found", reqId);
  },
};
