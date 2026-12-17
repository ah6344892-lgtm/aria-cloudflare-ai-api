import assert from "node:assert/strict";
import worker, { classifyIntent, redactPii, chunkText, cosine } from "../src/index.js";

const env = {
  ARIA_API_KEY: "test-key",
  AI: { async run(model, opts) {
    if (model.includes("bge")) return { data: (opts.text||[]).map(() => [1,0,0]) };
    return { response: "Theek hai boss" };
  }},
};
const req = (path, body, key="test-key") => new Request("https://worker.test"+path, {
  method: body ? "POST" : "GET",
  headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
  body: body ? JSON.stringify(body) : undefined,
});

let health = await (await worker.fetch(req("/health", null, ""), env)).json();
assert.equal(health.version, "13.0-global");
assert.ok(health.endpoints.includes("/v1/rag/query"));
assert.ok(health.endpoints.includes("/v1/sync/blobs"));
assert.ok(health.endpoints.includes("/v1/observability/otel"));
assert.ok(health.endpoints.includes("/mcp"));
assert.ok(health.endpoints.includes("/v1/security/safety-policy"));
assert.ok(health.endpoints.includes("/v1/localization/languages"));
assert.ok(health.endpoints.includes("/v1/status/public"));
assert.equal((await worker.fetch(req("/v1/models", null, "wrong"), env)).status, 401);
assert.equal(classifyIntent([{role:"user",content:"boss kya haal hai samjhao"}]), "roman_urdu");
assert.ok(redactPii("mail a@b.com phone 03001234567").text.includes("REDACTED"));
assert.ok(chunkText("hello ".repeat(500)).length > 1);
assert.equal(cosine([1,0],[1,0]), 1);
let emb = await (await worker.fetch(req("/v1/embeddings",{input:"hello"}), env)).json();
assert.equal(emb.data[0].embedding.length, 3);
let usage = await (await worker.fetch(req("/v1/usage"), env)).json();
assert.equal(usage.ok, true);
console.log("ARIA 13 tests passed");
