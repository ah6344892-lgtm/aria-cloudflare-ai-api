/**
 * ARIA 6.0 Pro — Dual-Brain Cloudflare Workers AI API (Roman Urdu + Pro Coding)
 * Auto-routes coding prompts to Qwen2.5-Coder-32B and Roman Urdu / chat / reasoning
 * to Qwen2.5-72B-Instruct, with automatic Llama-3.3-70B fallback.
 */

const MODEL_ALIASES = {
  "qwen-2.5-72b": "@cf/qwen/qwen2.5-72b-instruct",
  "qwen-2.5-coder-32b": "@cf/qwen/qwen2.5-coder-32b-instruct",
  "llama-3.3-70b": "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "deepseek-r1-32b": "@cf/deepseek-ai/deepseek-r1-distill-qwen-32b",
  "gemma-3-12b": "@cf/google/gemma-3-12b-it",
  "llama-3.1-8b": "@cf/meta/llama-3.1-8b-instruct-fast",
};

const CODING_REGEX =
  /```|(?:\b(?:python|javascript|typescript|php|laravel|livewire|html|css|sql|bash|powershell|react|node|api|endpoint|function|class|def |import |const |async |debug|refactor|bug|error|traceback|syntax|regex|ffmpeg|git|docker|json|script|code|coding)\b)/i;

const ROMAN_URDU_REGEX =
  /\b(?:kya|kia|kaise|kasy|kaisi|hai|hy|hain|ho|hoon|main|ma|tum|aap|ap|kar|kr|karo|kro|kren|karna|krna|bnani|banani|banao|bana|nahi|ni|nhi|theek|thik|acha|accha|bhai|yaar|boss|samjhao|batao|likho|chahiye|chahie|masla|kaam|abhi|pahly|pehle|baad|sath|saath|mera|meri|apna|apni|hamara|hm|hum)\b/i;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key",
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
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
  return messages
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
}

function detectIntentAndSelectModels(requested, messages, env) {
  const romanModel = env.ROMAN_URDU_MODEL || MODEL_ALIASES["qwen-2.5-72b"];
  const codingModel = env.CODING_MODEL || MODEL_ALIASES["qwen-2.5-coder-32b"];
  const fallbackModel = env.FALLBACK_MODEL || MODEL_ALIASES["llama-3.3-70b"];
  const fastFallback = MODEL_ALIASES["llama-3.1-8b"];

  const lastUserMsg = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  const isCoding = CODING_REGEX.test(lastUserMsg);
  const isRomanUrdu = ROMAN_URDU_REGEX.test(lastUserMsg);

  const cleanReq = typeof requested === "string" ? requested.trim() : "";
  if (cleanReq && cleanReq !== "auto" && cleanReq !== "default") {
    const explicit =
      cleanReq.startsWith("@cf/") || cleanReq.startsWith("@hf/")
        ? cleanReq
        : MODEL_ALIASES[cleanReq.toLowerCase()] || romanModel;
    return {
      isCoding,
      isRomanUrdu,
      candidates: [...new Set([explicit, fallbackModel, fastFallback])],
    };
  }

  // Smart auto-routing: Coding -> Qwen2.5-Coder-32B; Roman Urdu / General -> Qwen2.5-72B
  const primary = isCoding ? codingModel : romanModel;
  const secondary = isCoding ? romanModel : fallbackModel;
  return {
    isCoding,
    isRomanUrdu,
    candidates: [...new Set([primary, secondary, fallbackModel, fastFallback])],
  };
}

function enhanceMessages(messages, isCoding, isRomanUrdu) {
  const hasSystem = messages.some((m) => m.role === "system");
  const guidance = [
    isRomanUrdu
      ? "LANGUAGE RULE: User is writing in Roman Urdu (Urdu written in English/Latin letters). Reply naturally in clear Roman Urdu using Latin script only — NEVER switch to Arabic/Urdu script or Hindi Devanagari."
      : "",
    isCoding
      ? "CODING RULE: Provide complete, clean, production-ready code with zero placeholders. Explain briefly if helpful."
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
  // Strip <think>...</think> blocks from reasoning models cleanly
  return txt.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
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
        service: "ARIA 6.0 Pro — Dual-Brain Cloudflare AI API (Roman Urdu + Coding)",
        routing: {
          roman_urdu_and_chat: env.ROMAN_URDU_MODEL || MODEL_ALIASES["qwen-2.5-72b"],
          coding: env.CODING_MODEL || MODEL_ALIASES["qwen-2.5-coder-32b"],
          fallback: env.FALLBACK_MODEL || MODEL_ALIASES["llama-3.3-70b"],
        },
        auth_enabled: Boolean((env.ARIA_API_KEY || "").trim()),
        endpoints: ["/health", "/v1/models", "/v1/chat/completions", "/api/chat"],
      });
    }

    if (!isAuthorized(request, env)) {
      return jsonResponse({ error: { message: "Unauthorized: Invalid or missing API key.", type: "auth_error" } }, 401);
    }

    if (request.method === "GET" && path === "/v1/models") {
      const models = [
        { id: "auto", object: "model", owned_by: "aria-dual-router", cf_model: "auto (Qwen-72B + Coder-32B)" },
        ...Object.entries(MODEL_ALIASES).map(([alias, cfId]) => ({
          id: alias,
          object: "model",
          owned_by: "cloudflare-workers-ai",
          cf_model: cfId,
        })),
      ];
      return jsonResponse({ object: "list", data: models });
    }

    if (request.method === "POST" && (path === "/v1/chat/completions" || path === "/api/chat")) {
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

      const { isCoding, isRomanUrdu, candidates } = detectIntentAndSelectModels(body.model, messages, env);
      const finalMessages = enhanceMessages(messages, isCoding, isRomanUrdu);
      const temperature = typeof body.temperature === "number" ? body.temperature : isCoding ? 0.2 : 0.35;
      const max_tokens = typeof body.max_tokens === "number" ? Math.min(8192, Math.max(64, body.max_tokens)) : (isCoding ? 4096 : 2048);

      let lastErr = null;
      for (const cfModel of candidates) {
        try {
          const aiPromise = env.AI.run(cfModel, {
            messages: finalMessages,
            temperature,
            max_tokens,
            stream: Boolean(body.stream),
          });
          if (body.stream) {
            return new Response(aiPromise, {
              headers: { "Content-Type": "text/event-stream", ...CORS_HEADERS },
            });
          }
          const aiResult = await aiPromise;
          const replyText = extractReplyText(aiResult);
          if (!replyText) continue;

          if (path === "/api/chat") {
            return jsonResponse({
              ok: true,
              model: cfModel,
              routed_as: isCoding ? "coding" : isRomanUrdu ? "roman_urdu" : "general",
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
