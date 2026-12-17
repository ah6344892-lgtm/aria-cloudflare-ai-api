import assert from "node:assert/strict";
import worker, { classifyIntent, selectModelCandidates, timingSafeEqualStr } from "../src/index.js";

function makeReq(url, { method = "GET", headers = {}, body = undefined } = {}) {
  const init = { method, headers: { ...headers } };
  if (body !== undefined) {
    init.body = typeof body === "string" ? body : JSON.stringify(body);
    if (!init.headers["Content-Type"]) init.headers["Content-Type"] = "application/json";
  }
  return new Request(url, init);
}

function makeMockEnv(overrides = {}) {
  const calls = [];
  return {
    calls,
    env: {
      ARIA_API_KEY: "test_secret_key_70",
      REQUIRE_AUTH: "true",
      RATE_LIMIT_PER_MIN: "50",
      ALLOWED_ORIGINS: "https://aria.streamlit.app",
      AI: {
        async run(model, opts) {
          calls.push({ model, opts });
          if (overrides.failModels?.includes(model)) {
            throw new Error(`Simulated failure on ${model}`);
          }
          if (opts.stream) {
            const encoder = new TextEncoder();
            return new ReadableStream({
              start(controller) {
                controller.enqueue(encoder.encode('data: {"response":"Hello "}\n\n'));
                controller.enqueue(encoder.encode('data: {"response":"Boss!"}\n\n'));
                controller.enqueue(encoder.encode("data: [DONE]\n\n"));
                controller.close();
              },
            });
          }
          return { response: `Reply from ${model}` };
        },
      },
      ...overrides,
    },
  };
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

await test("timingSafeEqualStr works accurately", async () => {
  assert.equal(timingSafeEqualStr("abc123", "abc123"), true);
  assert.equal(timingSafeEqualStr("abc123", "abc124"), false);
  assert.equal(timingSafeEqualStr("abc", "abcd"), false);
});

await test("GET /health returns 200 with service metadata", async () => {
  const { env } = makeMockEnv();
  const res = await worker.fetch(makeReq("https://worker.test/health"), env);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.version, "7.0.0");
  assert.ok(res.headers.get("X-Request-Id"));
});

await test("Auth rejects missing or invalid key and accepts valid key", async () => {
  const { env } = makeMockEnv();
  const r1 = await worker.fetch(makeReq("https://worker.test/v1/models"), env);
  assert.equal(r1.status, 401);

  const r2 = await worker.fetch(
    makeReq("https://worker.test/v1/models", { headers: { Authorization: "Bearer wrong" } }),
    env
  );
  assert.equal(r2.status, 401);

  const r3 = await worker.fetch(
    makeReq("https://worker.test/v1/models", { headers: { Authorization: "Bearer test_secret_key_70" } }),
    env
  );
  assert.equal(r3.status, 200);

  const r4 = await worker.fetch(
    makeReq("https://worker.test/v1/models", { headers: { "x-api-key": "test_secret_key_70" } }),
    env
  );
  assert.equal(r4.status, 200);
});

await test("REQUIRE_AUTH=true fails closed when ARIA_API_KEY is empty", async () => {
  const { env } = makeMockEnv({ ARIA_API_KEY: "", REQUIRE_AUTH: "true" });
  const res = await worker.fetch(makeReq("https://worker.test/v1/models"), env);
  assert.equal(res.status, 401);
});

await test("Intent routing selects fast model for simple chat, coder for code, 72B for Roman Urdu/Urdu", async () => {
  const { env } = makeMockEnv();

  const c1 = selectModelCandidates("auto", [{ role: "user", content: "Hi, how are you?" }], env);
  assert.equal(c1.intent, "general_fast");
  assert.equal(c1.candidates[0], "@cf/meta/llama-3.1-8b-instruct-fast");

  const c2 = selectModelCandidates("auto", [{ role: "user", content: "Write a python script to parse json" }], env);
  assert.equal(c2.intent, "coding");
  assert.equal(c2.candidates[0], "@cf/qwen/qwen2.5-coder-32b-instruct");

  const c3 = selectModelCandidates("auto", [{ role: "user", content: "Boss kya haal hai, mujhe samjhao" }], env);
  assert.equal(c3.intent, "roman_urdu");
  assert.equal(c3.candidates[0], "@cf/qwen/qwen2.5-72b-instruct");

  const c4 = selectModelCandidates("auto", [{ role: "user", content: "میرا نام کیا ہے" }], env);
  assert.equal(c4.intent, "urdu_script");
  assert.equal(c4.candidates[0], "@cf/qwen/qwen2.5-72b-instruct");

  const c5 = selectModelCandidates("auto", [{ role: "user", content: "Create a 30s YouTube video script" }], env);
  assert.equal(c5.intent, "video_script");
  assert.equal(c5.candidates[0], "@cf/meta/llama-3.3-70b-instruct-fp8-fast");
});

await test("Fallback switches to secondary model without duplicating when primary succeeds", async () => {
  const m1 = makeMockEnv();
  const rOk = await worker.fetch(
    makeReq("https://worker.test/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: "Bearer test_secret_key_70" },
      body: { model: "auto", messages: [{ role: "user", content: "Hello" }] },
    }),
    m1.env
  );
  assert.equal(rOk.status, 200);
  assert.equal(m1.calls.length, 1);

  const m2 = makeMockEnv({ failModels: ["@cf/meta/llama-3.1-8b-instruct-fast"] });
  const rFb = await worker.fetch(
    makeReq("https://worker.test/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: "Bearer test_secret_key_70" },
      body: { model: "auto", messages: [{ role: "user", content: "Hello" }] },
    }),
    m2.env
  );
  assert.equal(rFb.status, 200);
  const dFb = await rFb.json();
  assert.equal(dFb.model, "@cf/google/gemma-3-12b-it");
  assert.equal(m2.calls.length, 2);
});

await test("Streaming SSE returns text/event-stream with chunks", async () => {
  const { env } = makeMockEnv();
  const res = await worker.fetch(
    makeReq("https://worker.test/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: "Bearer test_secret_key_70" },
      body: { model: "auto", stream: true, messages: [{ role: "user", content: "Hi" }] },
    }),
    env
  );
  assert.equal(res.status, 200);
  assert.ok(res.headers.get("Content-Type").includes("text/event-stream"));
  const txt = await res.text();
  assert.ok(txt.includes("Hello "));
  assert.ok(txt.includes("[DONE]"));
});

await test("Payload > 140KB returns 413 and invalid JSON returns 400", async () => {
  const { env } = makeMockEnv();
  const big = "a".repeat(150000);
  const rBig = await worker.fetch(
    makeReq("https://worker.test/api/chat", {
      method: "POST",
      headers: { Authorization: "Bearer test_secret_key_70" },
      body: JSON.stringify({ prompt: big }),
    }),
    env
  );
  assert.equal(rBig.status, 413);

  const rBad = await worker.fetch(
    makeReq("https://worker.test/api/chat", {
      method: "POST",
      headers: { Authorization: "Bearer test_secret_key_70" },
      body: "{bad json",
    }),
    env
  );
  assert.equal(rBad.status, 400);
});

await test("CORS restricts origin when ALLOWED_ORIGINS is configured", async () => {
  const { env } = makeMockEnv();
  const res = await worker.fetch(
    makeReq("https://worker.test/health", { headers: { Origin: "https://aria.streamlit.app" } }),
    env
  );
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), "https://aria.streamlit.app");
});

await test("GET /health/models?probe=true checks live fast model", async () => {
  const { env } = makeMockEnv();
  const res = await worker.fetch(
    makeReq("https://worker.test/health/models?probe=true", {
      headers: { Authorization: "Bearer test_secret_key_70" },
    }),
    env
  );
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  const fastEntry = data.models.find((m) => m.alias === "llama-3.1-8b");
  assert.equal(fastEntry.probe.ok, true);
});

console.log(`\nAll ${passed} Cloudflare Worker tests passed!`);
