/**
 * ARIA 6.0 Pro — High-Performance Multi-Brain Cloudflare Workers AI API
 * - Best-in-class Pakistani Roman Urdu & Urdu Script fluency (Qwen2.5-72B + Llama-4-Scout + Llama-3.3-70B-FP8)
 * - Pro Coding Brain (Qwen2.5-Coder-32B + Qwen2.5-72B + Llama-3.3-70B-FP8)
 * - Per-model soft timeout racing + SSE streaming + smart context windowing
 */

const MODEL_ALIASES = {
  "qwen-2.5-72b": "@cf/qwen/qwen2.5-72b-instruct",
  "qwen-2.5-coder-32b": "@cf/qwen/qwen2.5-coder-32b-instruct",
  "llama-3.3-70b": "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "llama-4-scout-17b": "@cf/meta/llama-4-scout-17b-16e-instruct",
  "qwq-32b": "@cf/qwen/qwq-32b",
  "mistral-small-24b": "@cf/mistralai/mistral-small-3.1-24b-instruct",
  "deepseek-r1-32b": "@cf/deepseek-ai/deepseek-r1-distill-qwen-32b",
  "gemma-3-12b": "@cf/google/gemma-3-12b-it",
  "llama-3.1-8b": "@cf/meta/llama-3.1-8b-instruct-fast",
};

const CODING_REGEX =
  /```|(?:\b(?:python|javascript|typescript|php|laravel|livewire|html|css|sql|bash|powershell|react|node|api|endpoint|function|class|def |import |const |async |debug|refactor|bug|error|traceback|syntax|regex|ffmpeg|git|docker|json|script|code|coding|website|cart|responsive)\b)/i;

const URDU_SCRIPT_REGEX = /[\u0600-\u06FF]/;

const ROMAN_URDU_REGEX =
  /\b(?:kya|kia|kaise|kasy|kaisi|hai|hy|hain|hn|ho|hoon|main|ma|mein|me|tum|aap|ap|kar|kr|karo|kro|kren|karna|krna|krta|krti|bnani|banani|banao|bana|bnayen|nahi|ni|nhi|theek|thik|acha|accha|bhai|yaar|boss|samjhao|batao|btayen|likho|likhen|chahiye|chahie|masla|kaam|abhi|pahly|pehle|baad|sath|saath|mera|meri|apna|apni|hamara|hm|hum|chalen|bhejen|chalao|dikhao|sunao|samajh|mushkil|aasan|tez|behtar|shukriya|meherbani|zaroor|bilkul|wese|lekin|magar|kionkih|kyunki|taake|takih|waghera|hona|hoga|hogi|rha|rhi|rhe|gya|gyi|gye|dia|di|diye|lia|li|liye|skta|skti|skte|chuka|chuki|mazeed|dono|koi|bhi|sirf|just)\b/i;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key",
};


const RATE_BUCKETS = new Map();
function checkRateLimit(request, limitPerMin = 60) {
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

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function isAuthorized(request, env) {
  const expected = (env.ARIA_API_KEY || "").trim();
  if (!expected) return true;
  const auth = request.headers.get("Authorization") || "";
  const xKey = request.headers.get("x-api-key") || "";
  const bearer = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  return bearer === expected || xKey.trim() === expected;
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

  // Keep system message + last 12 turns for fast inference
  if (cleaned.length <= 13) return cleaned;
  const firstSys = cleaned[0]?.role === "system" ? [cleaned[0]] : [];
  const tail = cleaned.slice(-12).filter((m, i) => !(i === 0 && firstSys.length && m === firstSys[0]));
  return [...firstSys, ...tail];
}

function detectIntentAndSelectModels(requested, messages, env) {
  const romanModel = env.ROMAN_URDU_MODEL || MODEL_ALIASES["qwen-2.5-72b"];
  const codingModel = env.CODING_MODEL || MODEL_ALIASES["qwen-2.5-coder-32b"];
  const fastBigModel = env.FALLBACK_MODEL || MODEL_ALIASES["llama-3.3-70b"];
  const scoutModel = MODEL_ALIASES["llama-4-scout-17b"];
  const fastFallback = MODEL_ALIASES["llama-3.1-8b"];

  const lastUserMsg = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  const isCoding = CODING_REGEX.test(lastUserMsg);
  const isUrduScript = URDU_SCRIPT_REGEX.test(lastUserMsg);
  const isRomanUrdu = !isUrduScript && ROMAN_URDU_REGEX.test(lastUserMsg);

  const cleanReq = typeof requested === "string" ? requested.trim() : "";
  if (cleanReq && cleanReq !== "auto" && cleanReq !== "default") {
    const explicit =
      cleanReq.startsWith("@cf/") || cleanReq.startsWith("@hf/")
        ? cleanReq
        : MODEL_ALIASES[cleanReq.toLowerCase()] || romanModel;
    return {
      isCoding,
      isUrduScript,
      isRomanUrdu,
      candidates: [...new Set([explicit, fastBigModel, scoutModel, fastFallback])],
    };
  }

  // Smart auto-routing:
  // Coding -> Qwen2.5-Coder-32B -> Llama-3.3-70B-FP8 -> Qwen2.5-72B -> Llama-4-Scout
  // Urdu / Chat -> Qwen2.5-72B -> Llama-3.3-70B-FP8 -> Llama-4-Scout -> Llama-3.1-8B
  const candidates = isCoding
    ? [codingModel, fastBigModel, romanModel, scoutModel, fastFallback]
    : [romanModel, fastBigModel, scoutModel, fastFallback];

  return {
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
      ? "PAKISTANI ROMAN URDU RULE: The user is writing in Roman Urdu (Pakistani Urdu in Latin script). Reply naturally in clear, polite, accurate Pakistani Roman Urdu using Latin letters ONLY. Use Pakistani phrasing ('theek', 'samajh', 'madad', 'zaroor', 'behtar', 'shukriya') — NEVER use Hindi/Sanskrit words ('kripaya', 'dhanyawad', 'samasya', 'aavashyakta') and NEVER switch to Devanagari or Urdu Arabic script unless requested."
      : "",
    isUrduScript
      ? "URDU SCRIPT RULE: Reply in clean, natural Pakistani Urdu script (اردو) with proper grammar and clear phrasing."
      : "",
    isCoding
      ? "CODING RULE: Provide complete, clean, production-grade code with zero placeholders or truncation. Keep explanations concise."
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

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (request.method === "GET" && (path === "/" || path === "/health")) {
      return jsonResponse({
        ok: true,
        service: "ARIA 6.0 Pro — High-Performance Multi-Brain Cloudflare AI API",
        routing: {
          urdu_and_chat: env.ROMAN_URDU_MODEL || MODEL_ALIASES["qwen-2.5-72b"],
          coding: env.CODING_MODEL || MODEL_ALIASES["qwen-2.5-coder-32b"],
          fast_fallback: env.FALLBACK_MODEL || MODEL_ALIASES["llama-3.3-70b"],
          multilingual_scout: MODEL_ALIASES["llama-4-scout-17b"],
        },
        auth_enabled: Boolean((env.ARIA_API_KEY || "").trim()),
        endpoints: ["/health", "/v1/models", "/v1/chat/completions", "/api/chat"],
      }, 200, { "Cache-Control": "public, max-age=120" });
    }

    if (!isAuthorized(request, env)) {
      return jsonResponse({ error: { message: "Unauthorized: Invalid or missing API key.", type: "auth_error" } }, 401);
    }

    if (request.method === "GET" && path === "/v1/models") {
      const models = [
        { id: "auto", object: "model", owned_by: "aria-multi-router", cf_model: "auto (Qwen-72B + Coder-32B + Llama-3.3-70B-FP8 + Llama-4-Scout)" },
        ...Object.entries(MODEL_ALIASES).map(([alias, cfId]) => ({
          id: alias,
          object: "model",
          owned_by: "cloudflare-workers-ai",
          cf_model: cfId,
        })),
      ];
      return jsonResponse({ object: "list", data: models }, 200, { "Cache-Control": "public, max-age=300" });
    }

    if (request.method === "POST" && (path === "/v1/chat/completions" || path === "/api/chat")) {
      const reqId = crypto.randomUUID().slice(0, 8);
      if (!checkRateLimit(request, 60)) {
        return jsonResponse(
          { error: { message: "Too many concurrent requests. Please retry in a few seconds.", type: "rate_limit" } },
          429,
          { "Retry-After": "5", "X-Request-Id": reqId }
        );
      }
      const contentLen = Number(request.headers.get("Content-Length") || 0);
      if (contentLen > 140000) {
        return jsonResponse(
          { error: { message: "Request payload too large (max 140KB).", type: "payload_too_large" } },
          413,
          { "X-Request-Id": reqId }
        );
      }
      if (!env.AI) {
        return jsonResponse(
          { error: { message: "Workers AI binding 'AI' is not configured in wrangler.toml.", type: "server_error" } },
          500
        );
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: { message: "Invalid JSON request body.", type: "invalid_request_error" } }, 400);
      }

      let messages = normalizeMessages(body.messages);
      if (messages.length === 0 && body.prompt) {
        if (body.system) messages.push({ role: "system", content: String(body.system) });
        messages.push({ role: "user", content: String(body.prompt) });
      }
      if (messages.length === 0) {
        return jsonResponse({ error: { message: "No messages or prompt provided.", type: "invalid_request_error" } }, 400);
      }

      const { isCoding, isUrduScript, isRomanUrdu, candidates } = detectIntentAndSelectModels(body.model, messages, env);
      const finalMessages = enhanceMessages(messages, isCoding, isUrduScript, isRomanUrdu);
      const temperature = typeof body.temperature === "number" ? body.temperature : isCoding ? 0.2 : 0.35;
      const max_tokens = typeof body.max_tokens === "number" ? Math.min(8192, Math.max(64, body.max_tokens)) : (isCoding ? 4096 : 2048);
      const perModelTimeoutMs = isCoding ? 55000 : 35000;

      let lastErr = null;
      for (const cfModel of candidates) {
        try {
          if (body.stream) {
            const streamRes = await env.AI.run(cfModel, {
              messages: finalMessages,
              temperature,
              max_tokens,
              stream: true,
            });
            return new Response(streamRes, {
              headers: { "Content-Type": "text/event-stream", ...CORS_HEADERS },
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

          if (path === "/api/chat") {
            return jsonResponse({
              ok: true,
              model: cfModel,
              routed_as: isCoding ? "coding" : isUrduScript ? "urdu_script" : isRomanUrdu ? "roman_urdu" : "general",
              reply: replyText,
            });
          }

          return jsonResponse({
            id: `chatcmpl-${crypto.randomUUID()}`,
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
          });
        } catch (err) {
          lastErr = err;
          // Brief jittered backoff before failing over to next brain under multi-user load
          await sleep(150 + Math.floor(Math.random() * 250));
        }
      }

      return jsonResponse(
        { error: { message: `All Workers AI models failed: ${lastErr?.message || String(lastErr)}`, type: "server_error" } },
        502
      );
    }

    return jsonResponse({ error: { message: `Not found: ${request.method} ${path}`, type: "not_found" } }, 404);
  },
};
