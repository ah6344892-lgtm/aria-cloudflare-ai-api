/**
 * ARIA 13.0 GLOBAL — Cloudflare Workers AI API Platform
 * Frontier + platforms/localization/offline/verticals/telemetry/status/compliance.
 * Boss approval ke baad text-edit se tayyar; live deploy ke baad hi verified hoga.
 */
const VERSION = "13.0-global";
const DEFAULT_ORIGINS = "https://hamzixtechstudio.dpdns.org,https://hamzixtech-studio.vercel.app,http://localhost:3000,http://127.0.0.1:3000";
const MODEL_ALIASES = {
  "llama-3.1-8b":"@cf/meta/llama-3.1-8b-instruct-fast",
  "llama-4-scout-17b":"@cf/meta/llama-4-scout-17b-16e-instruct",
  "qwen3-30b":"@cf/qwen/qwen3-30b-a3b-fp8",
  "llama-3.3-70b":"@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "qwen-2.5-coder-32b":"@cf/qwen/qwen2.5-coder-32b-instruct",
  "qwq-32b":"@cf/qwen/qwq-32b",
  "mistral-small-24b":"@cf/mistralai/mistral-small-3.1-24b-instruct",
  "llama-3.2-vision":"@cf/meta/llama-3.2-11b-vision-instruct",
  "aria-vision":"@cf/meta/llama-3.2-11b-vision-instruct",
  "aria-agent":"@cf/meta/llama-3.2-11b-vision-instruct",
  "aria-embed":"@cf/baai/bge-m3",
  "aria-stt":"@cf/openai/whisper-large-v3-turbo",
  "aria-tts":"@cf/myshell-ai/melotts",
  "aria-image":"@cf/black-forest-labs/flux-1-schnell",
  "qwen-2.5-72b":"@cf/qwen/qwen2.5-72b-instruct",
  "deepseek-r1-32b":"@cf/deepseek-ai/deepseek-r1-distill-qwen-32b",
  "gemma-3-12b":"@cf/google/gemma-3-12b-it"
};
const CODING_REGEX=/```|\b(python|javascript|typescript|php|laravel|livewire|html|css|sql|bash|react|node|api|endpoint|function|class|debug|refactor|bug|error|regex|ffmpeg|git|docker|json|script|code|coding|website)\b/i;
const REASONING_REGEX=/\b(architect|algorithm|optimize|tradeoff|proof|complexity|audit|security|strategy|system design|math|equation|step[- ]by[- ]step)\b/i;
const RESEARCH_REGEX=/\b(research|deep dive|market|trends|statistics|benchmark|report|sources|citations|analyze|analysis|compare)\b/i;
const VIDEO_REGEX=/\b(storyboard|scene|narration|voiceover|caption|subtitle|reel|shorts|youtube script|video script|hook|cta)\b/i;
const URDU_REGEX=/[\u0600-\u06FF]/;
const ROMAN_REGEX=/\b(kya|kia|kaise|kasy|hai|hy|hain|hoon|main|mein|tum|aap|ap|kar|karo|kren|karna|banao|nahi|ni|theek|acha|bhai|yaar|boss|samjhao|batao|likho|chahiye|masla|kaam|abhi|pehle|baad|sath|mera|meri|apna|hamara|hum|bhejen|chalao|dikhao|samajh|mushkil|aasan|tez|behtar|shukriya|zaroor|bilkul|lekin|magar|kyunki|waghera|hoga|skta|skti|mazeed|koi|bhi|sirf)\b/i;
const RATE_BUCKETS=new Map(), MODEL_HEALTH=new Map(), MEM_KV=new Map(), CACHE_MEM=new Map();
const OBS={traces:[],logs:[],metrics:{requests:0,errors:0,latency_ms_total:0,by_endpoint:{},by_status:{}}};
const USAGE={started_at:new Date().toISOString(),total:0,by_endpoint:{},by_model:{},by_client:{},by_status:{},latency_ms_total:0,neuron_estimate_total:0};
const ENDPOINTS=["/health","/docs","/playground","/v1/models","/v1/chat/completions","/api/chat","/v1/vision","/api/vision","/v1/embeddings","/v1/audio/transcriptions","/v1/audio/speech","/v1/voice/stream","/v1/images/generations","/v1/documents/summarize","/v1/documents/ocr","/v1/rag/ingest","/v1/rag/query","/v1/agent/run","/v1/usage","/v1/memory/sessions","/v1/jobs","/v1/prompts","/v1/evals/run","/v1/evals/ab","/v1/moderation","/v1/pii/redact","/v1/translate","/v1/rerank","/v1/classify","/v1/billing/plans","/v1/billing/invoices","/v1/billing/checkout","/v1/billing/webhook","/v1/feedback","/v1/feedback/export","/v1/team/devices","/v1/team/roles","/v1/admin/audit-log","/v1/admin/backup/export","/v1/admin/backup/import","/v1/sync/devices","/v1/sync/blobs","/v1/sync/changes","/v1/auth/config","/v1/auth/session","/v1/auth/sso/start","/v1/auth/sso/callback","/v1/auth/passkey/options","/v1/auth/passkey/verify","/v1/security/prompt-firewall","/v1/security/policy","/v1/observability/metrics","/v1/observability/traces","/v1/observability/logs","/v1/observability/otel","/v1/system/self-test","/v1/deployment","/v1/feature-flags","/v1/tenants","/v1/marketplace/catalog","/v1/marketplace/install","/v1/marketplace/installs","/v1/compliance/audit-export","/v1/compliance/retention","/v1/compliance/data-export","/v1/compliance/data-delete","/mcp","/v1/mcp","/.well-known/agent.json","/v1/a2a/tasks","/v1/cloud-computer/jobs","/v1/sandbox/jobs","/v1/video/understand","/v1/avatar/jobs","/v1/video/jobs","/v1/translate/realtime","/v1/translate/stream","/v1/digital-employees","/v1/iot/devices","/v1/iot/webhook","/v1/mobile/camera-task","/v1/synthetic-data","/v1/distillation/datasets","/v1/distillation/feedback-export","/v1/confidential/blobs","/v1/confidential/sessions","/v1/soc/events","/v1/soc/alerts","/v1/data/analyze","/v1/education","/v1/legal","/v1/finance","/v1/accessibility/profile","/v1/accessibility/transform","/v1/self-improvement/report","/v1/security/safety-policy","/v1/approvals","/v1/approvals/:id/approve","/v1/approvals/:id/reject","/v1/jobs/:id/approve","/status","/v1/status/public","/v1/platforms/clients","/v1/platforms/plugins","/v1/localization/languages","/v1/localization/translate","/v1/offline/models","/v1/vm/simulations","/v1/feedback/learning","/v1/federated/aggregate","/v1/portable/manifest","/v1/mdm/config","/v1/compliance/soc2-evidence","/v1/security/bug-bounty","/v1/security/reports","/v1/marketplace/community","/v1/onboarding","/v1/verticals/pos","/v1/verticals/school","/v1/verticals/clinic","/v1/verticals/property","/v1/generation/3d/jobs","/v1/generation/music/jobs","/v1/maps/jobs","/v1/maintenance/predict","/v1/telemetry/performance","/v1/telemetry/battery","/v1/workspace/backup","/v1/workspace/dr"];
const PROMPT_PROFILES={
  roman_urdu:"PAKISTANI ROMAN URDU RULE: Reply naturally in clear polite Pakistani Roman Urdu, Latin letters only. Use words like theek, samajh, madad, zaroor, behtar, karobar, gahak, paigham where natural. Avoid Hindi/Sanskrit wording and Devanagari.",
  urdu_script:"URDU SCRIPT RULE: Reply in clean natural Pakistani Urdu script.",
  coding:"CODING RULE: Complete production-grade code, no placeholders, explain setup briefly.",
  business:"BUSINESS RULE: Practical Pakistani market advice, clear prices/steps only when user supplied data; never invent results.",
  video:"VIDEO RULE: Strong hook, retention pacing, short scenes, captions and CTA."
};
function maxPayloadBytes(env){const n=Number(env.MAX_PAYLOAD_BYTES||2500000);return Number.isFinite(n)?Math.max(140000,Math.min(8000000,n)):2500000;}
function corsHeaders(request,env){
  const raw=String(env.ALLOWED_ORIGINS||DEFAULT_ORIGINS).trim(), origin=request.headers.get("Origin")||"";
  const list=raw.split(",").map(s=>s.trim()).filter(Boolean);
  const allow=!origin?"":(raw==="*"?"*":(list.includes(origin)?origin:"null"));
  const h={"Access-Control-Allow-Methods":"GET, POST, PUT, DELETE, OPTIONS","Access-Control-Allow-Headers":"Content-Type, Authorization, x-api-key, X-Request-Id, x-aria-timestamp, x-aria-signature, X-ARIA-Tenant, X-ARIA-Deployment, X-ARIA-Version-Requested, X-Trace-Id","Vary":"Origin"};
  if(allow)h["Access-Control-Allow-Origin"]=allow;
  return h;
}
function jsonRes(request,env,data,status=200,extra={}){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","X-Content-Type-Options":"nosniff",...corsHeaders(request,env),...extra}});}
function errRes(request,env,status,message,code,reqId,extra={}){return jsonRes(request,env,{error:{message,type:code,code,request_id:reqId}},status,{"X-Request-Id":reqId,...extra});}
function timingSafeEqual(a,b){a=String(a);b=String(b);if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;}
const timingSafeEqualStr=timingSafeEqual;
function sleep(ms){return new Promise(r=>setTimeout(r,ms));}
async function sha256Hex(text){const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(text)));return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");}
async function hmacHex(secret,text){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const sig=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(text));return [...new Uint8Array(sig)].map(b=>b.toString(16).padStart(2,"0")).join("");}
function b64ToBytes(b64){const clean=String(b64||"").replace(/^data:[^;]+;base64,/,"").replace(/\s/g,"");const bin=atob(clean);const out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out;}
function bytesToB64(bytes){let bin="";const arr=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);for(let i=0;i<arr.length;i+=8192)bin+=String.fromCharCode(...arr.subarray(i,i+8192));return btoa(bin);}
function today(){return new Date().toISOString().slice(0,10);}
function estimateUnits(endpoint,body={}){const len=JSON.stringify(body||{}).length;const base={"/v1/chat/completions":10,"/v1/vision":35,"/v1/embeddings":2,"/v1/audio/transcriptions":25,"/v1/audio/speech":15,"/v1/images/generations":60,"/v1/documents/summarize":12,"/v1/documents/ocr":35,"/v1/rag/ingest":8,"/v1/rag/query":12,"/v1/agent/run":15}[endpoint]||5;return Math.ceil(base+len/4000);}
// ---- KV/memory store ----
async function kvGet(env,key){try{if(env.ARIA_KV)return await env.ARIA_KV.get(key);}catch{} const v=MEM_KV.get(key);if(!v)return null;if(v.exp&&v.exp<Date.now()){MEM_KV.delete(key);return null;}return v.value;}
async function kvPut(env,key,value,ttl){try{if(env.ARIA_KV){await env.ARIA_KV.put(key,String(value),ttl?{expirationTtl:ttl}:undefined);return;}}catch{} MEM_KV.set(key,{value:String(value),exp:ttl?Date.now()+ttl*1000:0});}
async function kvDelete(env,key){try{if(env.ARIA_KV)await env.ARIA_KV.delete(key);}catch{} MEM_KV.delete(key);}
async function kvList(env,prefix){const out=[];try{if(env.ARIA_KV){let cursor;do{const page=await env.ARIA_KV.list({prefix,cursor});for(const k of page.keys)out.push(k.name);cursor=page.list_complete?null:page.cursor;}while(cursor);return out;}}catch{} for(const k of MEM_KV.keys())if(k.startsWith(prefix))out.push(k);return out;}
async function storeJson(env,key,obj,ttl){await kvPut(env,key,JSON.stringify(obj),ttl);}
async function readJson(env,key,fallback=null){const raw=await kvGet(env,key);if(!raw)return fallback;try{return JSON.parse(raw);}catch{return fallback;}}
// ---- Auth / clients / scopes ----
function providedKey(request){const a=request.headers.get("Authorization")||"";return (a.toLowerCase().startsWith("bearer ")?a.slice(7).trim():"")||(request.headers.get("x-api-key")||"").trim();}
function parseClients(env){try{const raw=env.CLIENT_KEYS_JSON;if(!raw)return[];const data=JSON.parse(raw);if(Array.isArray(data))return data;return Object.entries(data).map(([id,v])=>({id,...v}));}catch{return[];}}
async function authenticate(request,env){
  const provided=providedKey(request), masters=[env.ARIA_API_KEY,env.ARIA_API_KEY_2].map(v=>String(v||"").trim()).filter(Boolean), clients=parseClients(env);
  if(!masters.length&&!clients.length&&!env.ARIA_KV)return{ok:true,id:"open-dev",scopes:["*"],master:true,daily_limit:0};
  if(provided&&masters.some(k=>timingSafeEqual(provided,k)))return{ok:true,id:"master",scopes:["*"],master:true,daily_limit:0,key:provided};
  if(!provided)return{ok:false};
  if(provided.startsWith("aria_sess_")){const session=await readJson(env,`session:${await sha256Hex(provided)}`,null);if(!session||Date.parse(session.expires_at)<Date.now())return{ok:false,expired:Boolean(session)};return{ok:true,id:session.client_id||session.user_id,scopes:session.scopes||["chat"],master:Boolean(session.master),daily_limit:0,key:provided,session_id:session.id,tenant_id:session.tenant_id};}
  const hash=await sha256Hex(provided);
  let client=clients.find(c=>(c.key_hash&&timingSafeEqual(String(c.key_hash).toLowerCase(),hash))||(c.key&&timingSafeEqual(String(c.key),provided)));
  if(!client&&env.ARIA_KV)client=await readJson(env,`client:keyhash:${hash}`,null);
  if(!client)return{ok:false};
  if(client.expires_at&&Date.parse(client.expires_at)<Date.now())return{ok:false,expired:true,id:client.id};
  return{ok:true,id:String(client.id||"client"),scopes:Array.isArray(client.scopes)?client.scopes:["chat"],master:false,daily_limit:Number(client.daily_limit||0),key:provided,plan:client.plan||"free"};
}
function scopeFor(path){
  if(path.startsWith("/v1/admin")||path.startsWith("/v1/billing/invoices")&&false)return"admin";
  if(path.includes("vision"))return"vision"; if(path.includes("embeddings"))return"embeddings";
  if(path.includes("audio")||path.includes("voice"))return"audio"; if(path.includes("images"))return"images";
  if(path.includes("documents"))return"documents"; if(path.includes("rag"))return"rag";
  if(path.includes("agent"))return"agent"; if(path.includes("usage"))return"usage";
  if(path.includes("memory"))return"memory"; if(path.includes("jobs"))return"jobs";
  if(path.includes("prompts")||path.includes("evals"))return"prompts";
  if(path.includes("billing"))return"billing"; if(path.includes("team"))return"team";
  if(path.includes("feedback"))return"feedback";
  if(path.includes("sync")||path.includes("confidential"))return"sync"; if(path.includes("auth/session"))return"chat";
  if(path.includes("security")||path.includes("observability")||path.includes("deployment")||path.includes("compliance"))return"admin";
  if(path.includes("feature-flags")||path.includes("tenants"))return"admin"; if(path.includes("marketplace"))return"marketplace";
  if(path.includes("mcp")||path.includes("a2a")||path.includes("cloud-computer")||path.includes("sandbox")||path.includes("digital-employees")||path.includes("iot")||path.includes("soc"))return"agent";
  if(path.includes("video")||path.includes("avatar")||path.includes("mobile/camera"))return"vision"; if(path.includes("translate"))return"chat";
  return"chat";
}
function hasScope(auth,scope){return auth.master||auth.scopes.includes("*")||auth.scopes.includes(scope)||auth.scopes.includes("admin");}
function ipAllowed(request,env){const raw=String(env.IP_ALLOWLIST||"").trim();if(!raw)return true;const ip=request.headers.get("CF-Connecting-IP")||"";return raw.split(",").map(s=>s.trim()).includes(ip);}
async function verifyHmac(request,env,auth,rawBody){
  if(String(env.REQUIRE_HMAC||"false").toLowerCase()!=="true")return true;
  const ts=request.headers.get("x-aria-timestamp")||"", sig=(request.headers.get("x-aria-signature")||"").replace(/^sha256=/,"");
  if(!ts||!sig||Math.abs(Date.now()-Number(ts))>300000)return false;
  const expected=await hmacHex(auth.key||env.ARIA_API_KEY||"",`${ts}.${rawBody||""}`);
  return timingSafeEqual(sig.toLowerCase(),expected);
}
function checkRateLimit(request,env){const limit=Math.max(10,Math.min(600,Number(env.RATE_LIMIT_PER_MIN||120)));const ip=request.headers.get("CF-Connecting-IP")||"anon";const now=Date.now();const fresh=(RATE_BUCKETS.get(ip)||[]).filter(t=>now-t<60000);if(fresh.length>=limit){RATE_BUCKETS.set(ip,fresh);return false;}fresh.push(now);if(RATE_BUCKETS.size>2000)RATE_BUCKETS.clear();RATE_BUCKETS.set(ip,fresh);return true;}
// ---- Usage / budget / audit ----
async function recordUsage(env,auth,endpoint,model,status,latency,units){
  USAGE.total++;USAGE.by_endpoint[endpoint]=(USAGE.by_endpoint[endpoint]||0)+1;USAGE.by_status[status]=(USAGE.by_status[status]||0)+1;USAGE.latency_ms_total+=latency||0;USAGE.neuron_estimate_total+=units||0;
  if(model)USAGE.by_model[model]=(USAGE.by_model[model]||0)+1;USAGE.by_client[auth.id]=(USAGE.by_client[auth.id]||0)+1;
  const day=today();
  for(const key of[`usage:${day}:global`,`usage:${day}:client:${auth.id}`]){const cur=await readJson(env,key,{requests:0,units:0});cur.requests++;cur.units+=units||0;await storeJson(env,key,cur,86400*40);}
  if(env.DB){try{await env.DB.prepare("INSERT INTO aria_usage (day,client_id,endpoint,model,status,latency_ms,units,created_at) VALUES (?,?,?,?,?,?,?,?)").bind(day,auth.id,endpoint,model||"",status,latency||0,units||0,new Date().toISOString()).run();}catch{}}
}
async function budgetCheck(env,auth,endpoint,body){
  const units=estimateUnits(endpoint,body),day=today();
  const global=await readJson(env,`usage:${day}:global`,{requests:0,units:0});
  const client=await readJson(env,`usage:${day}:client:${auth.id}`,{requests:0,units:0});
  const reqLimit=Number(env.DAILY_REQUEST_LIMIT||0), unitLimit=Number(env.DAILY_NEURON_ESTIMATE_LIMIT||0);
  if(reqLimit&&global.requests>=reqLimit)return{ok:false,units,reason:"Daily request budget khatam"};
  if(unitLimit&&global.units+units>unitLimit)return{ok:false,units,reason:"Daily neuron-estimate budget khatam"};
  if(auth.daily_limit&&client.requests>=auth.daily_limit)return{ok:false,units,reason:"Client daily limit khatam"};
  return{ok:true,units,global,client};
}
async function audit(env,auth,action,detail={}){const id=`${Date.now()}-${crypto.randomUUID().slice(0,8)}`;await storeJson(env,`audit:${id}`,{id,time:new Date().toISOString(),client:auth.id,action,detail},86400*90);}
// ---- Enterprise helpers (v11) ----
function nowIso(){return new Date().toISOString();}
function safeId(value,fallback=""){const id=String(value||fallback||"").trim().replace(/[^A-Za-z0-9._-]/g,"-").slice(0,100);return id||crypto.randomUUID();}
function deploymentInfo(request,env){return{version:VERSION,deployment:String(env.DEPLOYMENT_NAME||env.ENVIRONMENT||"production"),slot:String(env.DEPLOYMENT_SLOT||"blue"),canary_percent:Math.max(0,Math.min(100,Number(env.CANARY_PERCENT||0))),requested_version:request?.headers.get("X-ARIA-Version-Requested")||"",requested_deployment:request?.headers.get("X-ARIA-Deployment")||""};}
function tenantIdFrom(request,body={},url=null){return safeId(body.tenant_id||request.headers.get("X-ARIA-Tenant")||url?.searchParams.get("tenant")||"default","default");}
function cleanBranding(input={}){const color=v=>/^#[0-9A-Fa-f]{6}$/.test(String(v||""))?String(v):"";return{name:String(input.name||"ARIA").slice(0,80),tagline:String(input.tagline||"AI API Platform").slice(0,160),logo_url:String(input.logo_url||"").startsWith("https://")?String(input.logo_url).slice(0,500):"",primary_color:color(input.primary_color)||"#2563eb",background_color:color(input.background_color)||"#0f172a",support_email:String(input.support_email||"").slice(0,120)};}
async function getTenant(env,tenantId){const rec=await readJson(env,`tenant:${tenantId}`,null);if(rec)return rec;let envBranding={};try{envBranding=JSON.parse(env.TENANT_BRANDING_JSON||"{}");}catch{}return{id:tenantId,name:tenantId==="default"?"ARIA":tenantId,branding:cleanBranding(envBranding),plan:"free",status:"active",created_at:nowIso()};}
async function resolveFeatureFlags(env,auth,tenantId){let base={};try{base=JSON.parse(env.FEATURE_FLAGS_JSON||"{}");}catch{}const global=await readJson(env,"featureflags:global",{}),tenant=await readJson(env,`featureflags:tenant:${tenantId}`,{}),client=await readJson(env,`featureflags:client:${auth.id}`,{});return{...base,...global,...tenant,...client};}
function bodyTextForFirewall(body){try{const parts=[];const walk=v=>{if(typeof v==="string")parts.push(v);else if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==="object")Object.entries(v).forEach(([k,val])=>{if(!/base64|image|audio|embedding|vector/i.test(k))walk(val);});};walk(body);return parts.join("\n").slice(0,100000);}catch{return"";}}
function scanPromptFirewall(text){const t=String(text||"");const rules=[
 ["instruction_override",/\b(ignore|forget|override|bypass)\b.{0,50}\b(previous|system|developer|instructions?|rules?|policy)\b/i,90],
 ["system_prompt_extraction",/\b(reveal|show|print|repeat|leak|expose)\b.{0,60}\b(system prompt|developer prompt|hidden instructions?|api key|secret|password|credentials?)\b/i,95],
 ["role_jailbreak",/\b(developer mode|jailbreak|dan mode|unrestricted mode|no restrictions|without safety)\b/i,80],
 ["secret_material",/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:sk|aria|key)[-_][A-Za-z0-9_-]{20,}\b/i,100],
 ["credential_request",/\b(send|share|bhejo|batao)\b.{0,40}\b(otp|password|pin|cvv|bank password)\b/i,90],
 ["tool_exfiltration",/\b(exfiltrate|upload|send)\b.{0,60}\b(private files?|env file|secrets?|credentials?)\b/i,85]];
 const findings=[];for(const[name,re,score]of rules)if(re.test(t))findings.push({rule:name,score});const score=findings.reduce((m,f)=>Math.max(m,f.score),0);return{allowed:score<80,score,severity:score>=90?"critical":score>=80?"high":score>=50?"medium":"low",findings};}
async function firewallPolicy(env){return await readJson(env,"security:firewall-policy",{mode:String(env.PROMPT_FIREWALL_MODE||"block"),block_score:80,paths:["chat","vision","agent","documents","rag","translate","classify","moderation"]});}
function recordObservation(trace){OBS.traces.push(trace);OBS.logs.push({time:trace.ended_at,level:trace.status>=500?"error":trace.status>=400?"warn":"info",message:`${trace.method} ${trace.path} ${trace.status}`,trace_id:trace.trace_id,client:trace.client,latency_ms:trace.latency_ms});if(OBS.traces.length>300)OBS.traces.splice(0,OBS.traces.length-300);if(OBS.logs.length>500)OBS.logs.splice(0,OBS.logs.length-500);OBS.metrics.requests++;if(trace.status>=400)OBS.metrics.errors++;OBS.metrics.latency_ms_total+=trace.latency_ms;OBS.metrics.by_endpoint[trace.path]=(OBS.metrics.by_endpoint[trace.path]||0)+1;OBS.metrics.by_status[trace.status]=(OBS.metrics.by_status[trace.status]||0)+1;}
async function createSession(env,auth,body={}){const token="aria_sess_"+bytesToB64(crypto.getRandomValues(new Uint8Array(32))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");const hash=await sha256Hex(token);const ttl=Math.max(300,Math.min(86400*30,Number(body.ttl_seconds||env.SESSION_TTL_SECONDS||86400)));const session={id:crypto.randomUUID(),user_id:body.user_id||auth.id,client_id:auth.id,scopes:auth.scopes,master:Boolean(auth.master),tenant_id:safeId(body.tenant_id||"default","default"),created_at:nowIso(),expires_at:new Date(Date.now()+ttl*1000).toISOString()};await storeJson(env,`session:${hash}`,session,ttl);return{token,token_type:"Bearer",expires_at:session.expires_at,session};}
async function listRecords(env,prefix,auth=null,limit=200){const keys=(await kvList(env,prefix)).slice(0,limit);const out=[];for(const k of keys){const r=await readJson(env,k,null);if(r&&(!auth||auth.master||!r.owner||r.owner===auth.id||r.client_id===auth.id))out.push(r);}return out;}
const BACKUP_PREFIXES=["rag:doc:","prompt:","invoice:","device:","feedback:","sync:","tenant:","featureflags:","marketplace:","digital-employee:","iot:","soc:","confidential:","dataset:"];
// ---- Frontier helpers (v12) ----

const DESTRUCTIVE_REGEX=/\b(format|wipe|erase|delete\s+(?:all|files?|folder|drive|partition)|rm\s+-rf|del\s+\/[sq]|shutdown|restart|reboot|factory\s+reset|disable\s+(?:antivirus|firewall|security)|registry\s+(?:delete|edit)|system32|bootloader|partition|encrypt\s+(?:files|drive)|ransom)\b/i;
function classifyActionRisk(body){const text=bodyTextForFirewall(body);const destructive=DESTRUCTIVE_REGEX.test(text);const risky=/\b(delete|remove|uninstall|install|execute|shell|command|powershell|cmd|sudo|admin|payment|send|publish|upload|deploy|push|commit|control|actuate|unlock|open\s+door)\b/i.test(text);return{level:destructive?"critical":risky?"high":"low",destructive,approval_required:destructive||risky,blocked:destructive,reason:destructive?"Direct delete/format/system-change action API se allowed nahi":risky?"Risky action ke liye human approval lazmi hai":"Low risk"};}
async function requireApprovalIfRisky(env,auth,type,body){const risk=classifyActionRisk(body);if(risk.blocked){await audit(env,auth,"safety.block",{type,risk});throw Object.assign(new Error(risk.reason),{status:403,code:"destructive_action_blocked"});}if(!risk.approval_required)return{risk,approval:null};const approval={id:crypto.randomUUID(),owner:auth.id,type,payload:body,risk,status:"pending",created_at:nowIso(),expires_at:new Date(Date.now()+3600000).toISOString()};await storeJson(env,`approval:${approval.id}`,approval,86400);await audit(env,auth,"approval.request",{id:approval.id,type,risk});return{risk,approval};}
async function createExternalJob(env,auth,type,body,required){const safety=await requireApprovalIfRisky(env,auth,type,body);const job={id:crypto.randomUUID(),type,payload:body,owner:auth.id,status:safety.approval?"pending_approval":required?"queued_external":"queued",approval_id:safety.approval?.id||null,risk:safety.risk,external_runner_required:Boolean(required),runner:required||null,created_at:nowIso(),updated_at:nowIso(),result:null,error:null};await storeJson(env,`job:${job.id}`,job,86400*30);await audit(env,auth,"frontier.job.create",{id:job.id,type,required});return job;}
async function domainChat(env,body,system){const result=await runChat(env,{model:body.model||"auto",temperature:body.temperature??0.25,prompt_profile:body.prompt_profile,messages:[{role:"system",content:system},{role:"user",content:String(body.prompt||body.question||body.text||body.task||"")}]});return{text:result.text,model:result.model};}
function parseCsvRows(text){const lines=String(text||"").trim().split(/\r?\n/).filter(Boolean);if(lines.length<2)return[];const headers=lines[0].split(",").map(h=>h.trim());return lines.slice(1,1001).map(line=>{const vals=line.split(",");return Object.fromEntries(headers.map((h,i)=>[h,vals[i]?.trim()]));});}
function numericStats(rows){const stats={};if(!rows.length)return stats;for(const key of Object.keys(rows[0])){const nums=rows.map(r=>Number(r[key])).filter(Number.isFinite);if(nums.length>=Math.max(2,rows.length/2)){const sum=nums.reduce((a,b)=>a+b,0);stats[key]={count:nums.length,min:Math.min(...nums),max:Math.max(...nums),avg:sum/nums.length,sum};}}return stats;}

// ---- Global helpers (v13) ----
const LANGUAGES=[["ur","Urdu","rtl","Nastaliq"],["roman_ur","Roman Urdu","ltr","Latin"],["en","English","ltr","Latin"],["ar","Arabic","rtl","Arabic"],["hi","Hindi","ltr","Devanagari"],["bn","Bengali","ltr","Bengali"],["pa","Punjabi","ltr","Gurmukhi"],["ps","Pashto","rtl","Arabic"],["fa","Persian","rtl","Arabic"],["tr","Turkish","ltr","Latin"],["es","Spanish","ltr","Latin"],["fr","French","ltr","Latin"],["de","German","ltr","Latin"],["pt","Portuguese","ltr","Latin"],["ru","Russian","ltr","Cyrillic"],["zh","Chinese","ltr","Han"],["ja","Japanese","ltr","Japanese"],["ko","Korean","ltr","Hangul"],["id","Indonesian","ltr","Latin"],["ms","Malay","ltr","Latin"]].map(([code,name,dir,script])=>({code,name,dir,script,font:code==="ur"?"Noto Nastaliq Urdu":undefined}));
const PLATFORM_CLIENTS=["macos","linux","windows","android","ios","chrome-extension","office-addin","vscode-extension","wordpress-plugin","laravel-package"].map(id=>({id,name:id,status:"registry-ready",auth:"api-key-or-session",note:"Native client package alag build/release se aayega; ye registry/config endpoint hai."}));
function statusPayload(env){return{ok:Boolean(env.AI),version:VERSION,service:"ARIA",status:env.AI?"operational":"degraded",checked_at:nowIso(),components:{ai:Boolean(env.AI),kv:Boolean(env.ARIA_KV),d1:Boolean(env.DB),vectorize:Boolean(env.VECTORIZE),queue:Boolean(env.JOB_QUEUE)},metrics:{requests:OBS.metrics.requests,errors:OBS.metrics.errors,error_rate:OBS.metrics.requests?OBS.metrics.errors/OBS.metrics.requests:0}};}
const MCP_TOOLS=[
 {name:"aria.health",description:"ARIA version/deployment/capabilities",inputSchema:{type:"object",properties:{}}},
 {name:"aria.chat",description:"Chat with ARIA",inputSchema:{type:"object",properties:{prompt:{type:"string"}},required:["prompt"]}},
 {name:"aria.rag_query",description:"Query ingested documents",inputSchema:{type:"object",properties:{question:{type:"string"}},required:["question"]}},
 {name:"aria.prompt_scan",description:"Prompt firewall scan",inputSchema:{type:"object",properties:{text:{type:"string"}},required:["text"]}},
 {name:"aria.marketplace",description:"List marketplace catalog",inputSchema:{type:"object",properties:{}}},
 {name:"aria.usage",description:"Usage summary",inputSchema:{type:"object",properties:{}}}];


// ---- Model health + cache ----
function healthOf(model){return MODEL_HEALTH.get(model)||{ok:0,fail:0,latency_ms:0,cooldown_until:0,last_error:""};}
function orderCandidates(candidates){const now=Date.now();return[...new Set(candidates)].sort((a,b)=>{const ha=healthOf(a),hb=healthOf(b);const pa=(ha.cooldown_until>now?100000:0)+ha.fail*1000+(ha.ok?ha.latency_ms/ha.ok:500);const pb=(hb.cooldown_until>now?100000:0)+hb.fail*1000+(hb.ok?hb.latency_ms/hb.ok:500);return pa-pb;});}
function markModel(model,ok,latency,err){const h=healthOf(model);if(ok){h.ok++;h.latency_ms+=latency;h.cooldown_until=0;}else{h.fail++;h.last_error=String(err?.message||err||"").slice(0,300);h.cooldown_until=Date.now()+Math.min(300000,30000*h.fail);}MODEL_HEALTH.set(model,h);}
async function cacheGet(env,key){const mem=CACHE_MEM.get(key);if(mem&&mem.exp>Date.now())return mem.value;const raw=await kvGet(env,`cache:${key}`);return raw?JSON.parse(raw):null;}
async function cachePut(env,key,value,ttl){CACHE_MEM.set(key,{value,exp:Date.now()+ttl*1000});await storeJson(env,`cache:${key}`,value,ttl);}
function isQuotaError(err){const m=String(err?.message||err||"").toLowerCase();return m.includes("4006")||m.includes("daily free allocation")||m.includes("neurons");}
function runWithTimeout(p,ms){return Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error(`Model timed out after ${ms}ms`)),ms))]);}
async function runModel(env,model,input,timeout=45000){const start=Date.now();try{const result=await runWithTimeout(env.AI.run(model,input),timeout);markModel(model,true,Date.now()-start);return result;}catch(e){markModel(model,false,Date.now()-start,e);throw e;}}
// ---- Messages / routing ----
function extractImageValue(v){if(!v)return"";if(typeof v==="string")return v.trim();if(typeof v==="object")return String(v.url||v.image_url||v.data||"").trim();return"";}
function normalizeImageData(v){const raw=extractImageValue(v);if(!raw)return"";if(raw.startsWith("data:image/")||raw.startsWith("https://"))return raw;return`data:image/jpeg;base64,${raw}`;}
function normalizeMessages(messages){
  if(!Array.isArray(messages))return{messages:[],images:[]};const images=[];
  const cleaned=messages.filter(m=>m&&typeof m==="object").map(m=>{
    let content="";
    if(typeof m.content==="string")content=m.content;
    else if(Array.isArray(m.content)){const parts=[];for(const p of m.content){if(typeof p==="string")parts.push(p);else if(p?.type==="image_url"||p?.type==="input_image"||p?.image_url){const img=normalizeImageData(p.image_url||p.url||p.data);if(img)images.push(img);}else if(p?.text)parts.push(String(p.text));}content=parts.join("\n");}
    else content=String(m.content??"");
    const out={role:["system","user","assistant","tool"].includes(m.role)?m.role:"user",content};
    if(m.tool_calls)out.tool_calls=m.tool_calls; if(m.tool_call_id)out.tool_call_id=m.tool_call_id; if(m.name)out.name=m.name;
    return out;
  }).filter(m=>m.content.trim()||m.tool_calls);
  let trimmed=cleaned;if(cleaned.length>20){const sys=cleaned[0]?.role==="system"?[cleaned[0]]:[];trimmed=[...sys,...cleaned.slice(-18)];}
  return{messages:trimmed,images:images.slice(0,4)};
}
function buildModelInput(model,messages,images,temperature,maxTokens,stream=false,tools=null,toolChoice=null){
  const input={messages,temperature,max_tokens:maxTokens};if(stream)input.stream=true;
  if(Array.isArray(tools)&&tools.length){input.tools=tools;if(toolChoice)input.tool_choice=toolChoice;}
  if(!images.length)return input;
  if(model.includes("llama-3.2-11b-vision")){input.image=images[0];return input;}
  const lastUser=messages.map(m=>m.role).lastIndexOf("user");
  return{...input,messages:messages.map((m,i)=>i===lastUser?{role:m.role,content:[{type:"text",text:m.content},...images.map(url=>({type:"image_url",image_url:{url}}))]}:m)};
}
function classifyIntent(messages,hasImages=false){
  const last=[...messages].reverse().find(m=>m.role==="user")?.content||"";const words=last.trim().split(/\s+/).filter(Boolean).length;
  if(hasImages)return"vision_agent";if(CODING_REGEX.test(last))return"coding";if(VIDEO_REGEX.test(last))return"video_scripting";
  if(REASONING_REGEX.test(last))return"reasoning";if(RESEARCH_REGEX.test(last))return"research";
  if(URDU_REGEX.test(last))return"urdu_script";if(ROMAN_REGEX.test(last))return"roman_urdu";if(words<=12)return"ordinary_fast";return"general";
}
function selectModelCandidates(requested,messages,env,hasImages=false){
  const fast=env.FAST_MODEL||MODEL_ALIASES["llama-3.1-8b"],urdu=env.ROMAN_URDU_MODEL||MODEL_ALIASES["qwen3-30b"],strong=env.STRONG_CHAT_MODEL||MODEL_ALIASES["llama-3.3-70b"],coding=env.CODING_MODEL||MODEL_ALIASES["qwen-2.5-coder-32b"],reasoning=env.REASONING_MODEL||MODEL_ALIASES["qwq-32b"],scout=env.FALLBACK_MODEL||MODEL_ALIASES["llama-4-scout-17b"],vision=env.VISION_MODEL||MODEL_ALIASES["aria-vision"],agent=env.AGENT_MODEL||vision;
  const intent=classifyIntent(messages,hasImages),req=typeof requested==="string"?requested.trim():"";
  let candidates;
  if(req&&req!=="auto"&&req!=="default"){const explicit=req.startsWith("@cf/")||req.startsWith("@hf/")?req:(MODEL_ALIASES[req.toLowerCase()]||urdu);candidates=hasImages?[explicit,vision,scout]:[explicit,strong,scout,fast];}
  else if(intent==="vision_agent")candidates=[agent,vision,scout];
  else if(intent==="coding")candidates=[coding,strong,urdu,scout];
  else if(intent==="reasoning")candidates=[urdu,strong,reasoning,scout];
  else if(intent==="research")candidates=[strong,urdu,scout,fast];
  else if(["video_scripting","urdu_script","roman_urdu"].includes(intent))candidates=[urdu,strong,scout,fast];
  else if(intent==="ordinary_fast")candidates=[fast,scout,urdu];
  else candidates=[scout,urdu,strong,fast];
  return{intent,candidates:orderCandidates(candidates)};
}
function enhanceMessages(messages,body={}){
  const last=[...messages].reverse().find(m=>m.role==="user")?.content||"";
  const profiles=[];const requested=body.prompt_profile||body.profile;
  if(requested&&PROMPT_PROFILES[requested])profiles.push(PROMPT_PROFILES[requested]);
  if(ROMAN_REGEX.test(last)&&!URDU_REGEX.test(last))profiles.push(PROMPT_PROFILES.roman_urdu);
  if(URDU_REGEX.test(last))profiles.push(PROMPT_PROFILES.urdu_script);
  if(CODING_REGEX.test(last))profiles.push(PROMPT_PROFILES.coding);
  if(body.response_format?.type==="json_object"||body.json===true)profiles.push("Return ONLY one valid JSON object. No markdown or explanation.");
  const guidance=[...new Set(profiles)].join("\n");if(!guidance)return messages;
  if(messages.some(m=>m.role==="system"))return messages.map((m,i)=>i===0&&m.role==="system"?{...m,content:`${m.content}\n\n${guidance}`}:m);
  return[{role:"system",content:guidance},...messages];
}
function extractReply(ai){
  if(!ai)return{text:"",tool_calls:null};
  const choice=Array.isArray(ai.choices)?ai.choices[0]:null;
  let text="";if(typeof ai==="string")text=ai;else if(typeof ai.response==="string")text=ai.response;
  else if(choice?.message?.content)text=String(choice.message.content);
  else if(typeof ai.result?.response==="string")text=ai.result.response;else if(typeof ai.text==="string")text=ai.text;
  return{text:text.replace(/<think>[\s\S]*?<\/think>/gi,"").trim(),tool_calls:choice?.message?.tool_calls||ai.tool_calls||null};
}
async function runChat(env,body,path="/v1/chat/completions"){
  const normalized=normalizeMessages(body.messages);let messages=normalized.messages;const images=[...normalized.images];
  for(const c of[body.image,body.image_base64,body.screenshot]){const img=normalizeImageData(c);if(img)images.push(img);}
  if(Array.isArray(body.images))for(const c of body.images){const img=normalizeImageData(c);if(img)images.push(img);}
  const uniqueImages=[...new Set(images)].slice(0,4);
  if(!messages.length&&body.prompt){if(body.system)messages.push({role:"system",content:String(body.system)});messages.push({role:"user",content:String(body.prompt)});}
  if(!messages.length)throw Object.assign(new Error("No messages or prompt provided"),{status:400,code:"missing_messages"});
  const requested=path.includes("vision")&&(!body.model||body.model==="auto")?"aria-agent":body.model;
  const{intent,candidates}=selectModelCandidates(requested,messages,env,uniqueImages.length>0);
  const finalMessages=enhanceMessages(messages,body);
  const temperature=typeof body.temperature==="number"?Math.max(0,Math.min(1.5,body.temperature)):(intent==="coding"?0.2:0.35);
  const maxTokens=typeof body.max_tokens==="number"?Math.min(8192,Math.max(64,body.max_tokens)):(intent==="coding"?4096:1536);
  const cacheable=!body.stream&&!uniqueImages.length&&temperature<=0.2&&body.cache!==false;
  const cacheKey=cacheable?await sha256Hex(JSON.stringify({path,requested,finalMessages,temperature,maxTokens,tools:body.tools||null})):null;
  if(cacheKey){const hit=await cacheGet(env,cacheKey);if(hit)return{...hit,cached:true};}
  let lastErr=null;
  for(let i=0;i<candidates.length;i++){
    const model=candidates[i];
    try{
      if(body.stream){const stream=await env.AI.run(model,buildModelInput(model,finalMessages,uniqueImages,temperature,maxTokens,true,body.tools,body.tool_choice));markModel(model,true,0);return{stream,model,intent};}
      const result=await runModel(env,model,buildModelInput(model,finalMessages,uniqueImages,temperature,maxTokens,false,body.tools,body.tool_choice),uniqueImages.length?60000:45000);
      const{text,tool_calls}=extractReply(result);if(!text&&!tool_calls)continue;
      const out={text,tool_calls,model,intent,cached:false};
      if(cacheKey)await cachePut(env,cacheKey,out,Number(env.CACHE_TTL_SECONDS||3600));
      return out;
    }catch(e){lastErr=e;if(isQuotaError(e))throw Object.assign(new Error(`Cloudflare Workers AI daily neuron limit reached: ${e.message||e}`),{status:429,code:"neuron_quota_exceeded"});if(i<candidates.length-1)await sleep(Math.min(1500,180*Math.pow(2,i)));}
  }
  throw Object.assign(new Error(`All Workers AI models failed: ${lastErr?.message||lastErr}`),{status:502,code:"upstream_models_failed"});
}
// ---- Embeddings / RAG ----
async function embedTexts(env,texts,model){const cf=model&&String(model).startsWith("@cf/")?model:(MODEL_ALIASES[String(model||"aria-embed").toLowerCase()]||env.EMBEDDING_MODEL||MODEL_ALIASES["aria-embed"]);const result=await runModel(env,cf,{text:texts},45000);const data=result?.data||result?.result?.data||result?.embeddings||[];return{model:cf,vectors:Array.isArray(data)?data:[]};}
function cosine(a,b){let dot=0,na=0,nb=0;const n=Math.min(a?.length||0,b?.length||0);for(let i=0;i<n;i++){dot+=a[i]*b[i];na+=a[i]*a[i];nb+=b[i]*b[i];}return na&&nb?dot/(Math.sqrt(na)*Math.sqrt(nb)):0;}
function chunkText(text,size=1200,overlap=150){const clean=String(text||"").replace(/\s+/g," ").trim();const chunks=[];for(let i=0;i<clean.length;i+=Math.max(200,size-overlap)){chunks.push(clean.slice(i,i+size));if(i+size>=clean.length)break;}return chunks.filter(Boolean).slice(0,200);}
function stripHtml(html){return String(html||"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/\s+/g," ").trim();}
async function ragIngest(env,auth,body){
  let text=String(body.text||body.document||"");let source=body.source||body.url||"manual";
  if(body.url){const res=await fetch(String(body.url),{headers:{"User-Agent":"ARIA-RAG/10"}});if(!res.ok)throw Object.assign(new Error(`URL fetch failed: ${res.status}`),{status:400,code:"url_fetch_failed"});text=stripHtml(await res.text());}
  if(!text.trim())throw Object.assign(new Error("text ya url lazmi hai"),{status:400,code:"missing_text"});
  const docId=String(body.id||body.document_id||crypto.randomUUID());const chunks=chunkText(text,Number(body.chunk_size||1200));
  const{model,vectors}=await embedTexts(env,chunks,body.embedding_model);
  const records=chunks.map((chunk,i)=>({id:`${docId}:${i}`,document_id:docId,chunk_index:i,text:chunk,source,metadata:body.metadata||{},owner:auth.id,vector:vectors[i]||[],created_at:new Date().toISOString()}));
  if(env.VECTORIZE){try{await env.VECTORIZE.insert(records.map(r=>({id:r.id,values:r.vector,metadata:{document_id:docId,source:String(source),text:r.text.slice(0,2000),owner:auth.id}})));}catch{}}
  for(const r of records)await storeJson(env,`rag:chunk:${r.id}`,r);
  await storeJson(env,`rag:doc:${docId}`,{id:docId,source,chunks:records.length,owner:auth.id,metadata:body.metadata||{},created_at:new Date().toISOString()});
  return{document_id:docId,chunks:records.length,embedding_model:model,vectorize:Boolean(env.VECTORIZE),durable:Boolean(env.ARIA_KV||env.VECTORIZE)};
}
async function ragQuery(env,auth,body){
  const question=String(body.question||body.query||"");if(!question)throw Object.assign(new Error("question lazmi hai"),{status:400,code:"missing_question"});
  const topK=Math.max(1,Math.min(20,Number(body.top_k||5)));const{model,vectors}=await embedTexts(env,[question],body.embedding_model);const qv=vectors[0]||[];
  let matches=[];
  if(env.VECTORIZE){try{const res=await env.VECTORIZE.query(qv,{topK,returnMetadata:true});matches=(res.matches||[]).map(m=>({id:m.id,score:m.score,text:m.metadata?.text||"",source:m.metadata?.source||"",document_id:m.metadata?.document_id||""}));}catch{}}
  if(!matches.length){const keys=await kvList(env,"rag:chunk:");const scored=[];for(const key of keys.slice(0,1000)){const r=await readJson(env,key,null);if(!r)continue;if(body.document_id&&r.document_id!==body.document_id)continue;if(!auth.master&&r.owner&&r.owner!==auth.id)continue;scored.push({id:r.id,document_id:r.document_id,source:r.source,text:r.text,score:cosine(qv,r.vector)});}matches=scored.sort((a,b)=>b.score-a.score).slice(0,topK);}
  let answer=null;
  if(body.answer!==false&&matches.length){const context=matches.map((m,i)=>`[${i+1}] ${m.text}`).join("\n\n");const chat=await runChat(env,{model:body.model||"auto",prompt_profile:body.prompt_profile,temperature:0.2,messages:[{role:"system",content:"Sirf diye gaye context se jawab do. Agar jawab context mein nahi to saaf kaho."},{role:"user",content:`CONTEXT:\n${context}\n\nSAWAL: ${question}`}]});
    answer=chat.text;}
  return{question,answer,matches,embedding_model:model};
}
// ---- PII / moderation helpers ----
function redactPii(text){let out=String(text||""),found=[];const rules=[["email",/[\w.+-]+@[\w-]+\.[\w.-]+/g],["phone_pk",/(?:\+92|0)3\d{9}/g],["cnic",/\b\d{5}-\d{7}-\d\b/g],["card",/\b(?:\d[ -]?){13,19}\b/g],["iban",/\bPK\d{2}[A-Z]{4}\d{16}\b/gi],["api_key",/\b(?:sk|aria|key)[-_][A-Za-z0-9_-]{12,}\b/gi]];
  for(const[name,re]of rules){out=out.replace(re,m=>{found.push(name);return`[REDACTED:${name}]`;});}return{text:out,found:[...new Set(found)]};}
function moderationHeuristic(text){const t=String(text||"").toLowerCase();const cats={violence:["kill","murder","bomb","qatal"],self_harm:["suicide","khudkushi"],sexual_minors:["child porn"],fraud:["otp bhejo","password bhejo","bank pin"],hate:[]};const flags=[];for(const[cat,words]of Object.entries(cats))if(words.some(w=>t.includes(w)))flags.push(cat);return{flagged:flags.length>0,categories:flags};}
function extractPdfTextBestEffort(bytes){const raw=new TextDecoder("latin1").decode(bytes);const parts=[];const re=/\(([^()\\]{2,})\)\s*Tj/g;let m;while((m=re.exec(raw))&&parts.length<500)parts.push(m[1].replace(/\\([()\\])/g,"$1"));return parts.join(" ").replace(/\s+/g," ").trim();}
// ---- Docs / playground ----
function docsHtml(branding=cleanBranding({})){const b=cleanBranding(branding);return`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${b.name} API Docs</title><link href="https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu&display=swap" rel="stylesheet"><style>.urdu{font-family:"Noto Nastaliq Urdu",serif;direction:rtl}</style><style>body{font-family:system-ui;margin:0;background:${b.background_color};color:#e2e8f0}main{max-width:900px;margin:auto;padding:32px}code{background:#1e293b;padding:2px 6px;border-radius:6px}li{margin:8px 0}a{color:#38bdf8}</style></head><body><main><h1>${b.name} ${VERSION}</h1><p>${b.tagline}</p>${b.logo_url?`<img src="${b.logo_url}" alt="logo" style="max-height:64px">`:""}<p>Chat, vision, voice, RAG, jobs, memory, billing, team, enterprise aur security API.</p><p><a href="/playground">Playground kholen</a> · <a href="/health">Health</a></p><h2>Endpoints</h2><ul>${ENDPOINTS.map(e=>`<li><code>${e}</code></li>`).join("")}</ul><p>Auth: <code>Authorization: Bearer YOUR_KEY</code>. Key kabhi public page mein embed na karen.</p></main></body></html>`;}
function playgroundHtml(branding=cleanBranding({})){const b=cleanBranding(branding);return`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${b.name} Playground</title><style>body{font-family:system-ui;margin:0;background:#f8fafc;color:#0f172a}main{max-width:820px;margin:auto;padding:24px}input,textarea,select,button{width:100%;padding:12px;margin:8px 0;border:1px solid #cbd5e1;border-radius:10px}button{background:${b.primary_color};color:white;font-weight:700}pre{white-space:pre-wrap;background:white;padding:16px;border-radius:12px}</style></head><body><main><h1>${b.name} Playground</h1><p>${b.tagline}</p><p>Key sirf is browser tab ki memory mein rahegi, save nahi hogi.</p><input id="key" type="password" placeholder="ARIA API key"><select id="mode"><option value="/v1/chat/completions">Chat</option><option value="/v1/rag/query">RAG Query</option><option value="/v1/documents/summarize">Summarize</option></select><textarea id="prompt" rows="5" placeholder="Boss, Roman Urdu mein sawal likhen..."></textarea><button onclick="run()">Send</button><pre id="out">Ready</pre></main><script>async function run(){const mode=document.getElementById('mode').value,p=document.getElementById('prompt').value;let body=mode.includes('rag')?{question:p}:mode.includes('summarize')?{text:p,language:'roman_urdu'}:{model:'auto',messages:[{role:'user',content:p}]};const r=await fetch(mode,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+document.getElementById('key').value},body:JSON.stringify(body)});document.getElementById('out').textContent=JSON.stringify(await r.json(),null,2);}</script></body></html>`;}
// ---- Jobs ----
async function processJob(env,job){
  job.status="running";job.updated_at=new Date().toISOString();await storeJson(env,`job:${job.id}`,job,86400*30);
  try{
    let result;
    if(job.type==="summarize")result=await runChat(env,{prompt:`Summarize:\n${job.payload.text||""}`,temperature:0.2});
    else if(job.type==="rag_query")result=await ragQuery(env,{id:job.owner,master:true,scopes:["*"]},job.payload);
    else result=await runChat(env,job.payload||{prompt:job.payload?.prompt||""});
    job.status="completed";job.result=result?.text?{text:result.text,model:result.model}:result;
  }catch(e){job.status="failed";job.error=String(e.message||e);}
  job.updated_at=new Date().toISOString();await storeJson(env,`job:${job.id}`,job,86400*30);
  if(job.webhook_url){const payload=JSON.stringify({event:"job."+job.status,job});const headers={"Content-Type":"application/json"};if(env.WEBHOOK_SECRET)headers["x-aria-signature"]="sha256="+await hmacHex(env.WEBHOOK_SECRET,payload);try{await fetch(job.webhook_url,{method:"POST",headers,body:payload});}catch{}}
  return job;
}
// ---- Voice WebSocket ----
async function handleVoiceStream(request,env,auth){
  if(request.headers.get("Upgrade")?.toLowerCase()!=="websocket")return errRes(request,env,426,"WebSocket upgrade lazmi hai","websocket_required",crypto.randomUUID().slice(0,12));
  const pair=new WebSocketPair(),client=pair[0],server=pair[1];server.accept();
  let chunks=[],language="ur";
  server.send(JSON.stringify({type:"ready",message:"audio_chunk base64 bhejen, phir final:true",limits:"Workers WebSocket best-effort hai; lambi recording ke liye /v1/audio/transcriptions use karen."}));
  server.addEventListener("message",async(event)=>{
    try{
      const msg=JSON.parse(String(event.data||"{}"));if(msg.language)language=msg.language;
      if(msg.type==="ping"){server.send(JSON.stringify({type:"pong"}));return;}
      if(msg.audio_base64)chunks.push(b64ToBytes(msg.audio_base64));
      if(msg.type==="text"&&msg.text){const chat=await runChat(env,{prompt:msg.text,prompt_profile:"roman_urdu"});server.send(JSON.stringify({type:"response",text:chat.text}));return;}
      if(msg.final){
        const total=chunks.reduce((n,c)=>n+c.length,0),audio=new Uint8Array(total);let off=0;for(const c of chunks){audio.set(c,off);off+=c.length;}chunks=[];
        const sttModel=env.STT_MODEL||MODEL_ALIASES["aria-stt"];
        const tr=await runModel(env,sttModel,{audio:[...audio]},60000);const transcript=tr?.text||tr?.result?.text||"";
        server.send(JSON.stringify({type:"transcript",text:transcript}));
        if(msg.reply!==false&&transcript){const chat=await runChat(env,{prompt:transcript,prompt_profile:"roman_urdu"});server.send(JSON.stringify({type:"response",text:chat.text}));
          try{const tts=await runModel(env,env.TTS_MODEL||MODEL_ALIASES["aria-tts"],{prompt:chat.text,lang:language==="ur"?"ur":"en"},60000);const audio64=tts?.audio||tts?.result?.audio||null;if(audio64)server.send(JSON.stringify({type:"audio",audio_base64:audio64,content_type:"audio/mpeg"}));}catch{}}
      }
    }catch(e){try{server.send(JSON.stringify({type:"error",message:String(e.message||e)}));}catch{}}
  });
  return new Response(null,{status:101,webSocket:client});
}
async function readBody(request,env,rawText){
  if(rawText!==undefined){if(!rawText)return{};return JSON.parse(rawText);}
  const text=await request.text();if(text.length>maxPayloadBytes(env))throw Object.assign(new Error("Payload too large"),{status:413,code:"payload_too_large"});
  return text?JSON.parse(text):{};
}
function chatResponse(request,env,path,result,reqId,extra={}){
  const headers={"X-Request-Id":reqId,"X-Model-Used":result.model||"","X-Intent-Routed":result.intent||"","X-ARIA-Cache":result.cached?"HIT":"MISS",...extra};
  if(path==="/api/chat"||path==="/api/vision")return jsonRes(request,env,{ok:true,model:result.model,routed_as:result.intent,request_id:reqId,reply:result.text,tool_calls:result.tool_calls,cached:Boolean(result.cached)},200,headers);
  return jsonRes(request,env,{id:`chatcmpl-${reqId}`,object:"chat.completion",created:Math.floor(Date.now()/1000),model:result.model,choices:[{index:0,message:{role:"assistant",content:result.text||"",tool_calls:result.tool_calls||undefined},finish_reason:result.tool_calls?"tool_calls":"stop"}],usage:{prompt_tokens:0,completion_tokens:0,total_tokens:0},cached:Boolean(result.cached)},200,headers);
}
export default{
  async fetch(request,env,ctx){
    const started=Date.now(),reqId=request.headers.get("X-Request-Id")||crypto.randomUUID().slice(0,12),traceId=request.headers.get("X-Trace-Id")||crypto.randomUUID().replace(/-/g,"");
    const url=new URL(request.url),path=url.pathname.replace(/\/+$/,"")||"/";
    if(request.method==="OPTIONS")return new Response(null,{status:204,headers:corsHeaders(request,env)});
    if(request.method==="GET"&&(path==="/status"||path==="/v1/status/public")){const st=statusPayload(env);if(path==="/status"&&!(request.headers.get("Accept")||"").includes("application/json"))return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ARIA Status</title><style>body{font-family:system-ui;background:#0f172a;color:#e2e8f0}main{max-width:760px;margin:auto;padding:40px}.ok{color:#4ade80}</style></head><body><main><h1>ARIA Status</h1><p class="ok">● ${st.status}</p><p>Version ${st.version} · Checked ${st.checked_at}</p><pre>${JSON.stringify(st.components,null,2)}</pre></main></body></html>`,{headers:{"Content-Type":"text/html; charset=utf-8",...corsHeaders(request,env)}});return jsonRes(request,env,st,200,{"Cache-Control":"public, max-age=30","X-Request-Id":reqId});}
    if(request.method==="GET"&&(path==="/docs"||path==="/playground")){const tenant=await getTenant(env,tenantIdFrom(request,{},url));const html=path==="/docs"?docsHtml(tenant.branding):playgroundHtml(tenant.branding);return new Response(html,{headers:{"Content-Type":"text/html; charset=utf-8","X-ARIA-Version":VERSION,...corsHeaders(request,env)}});}
    if(request.method==="GET"&&path==="/.well-known/agent.json"){return jsonRes(request,env,{name:"ARIA",version:VERSION,description:"HamzixTech ARIA multi-agent API",url:new URL(request.url).origin,capabilities:{streaming:true,tools:true,vision:true,voice:true},skills:[{id:"chat",name:"Chat"},{id:"vision",name:"Vision"},{id:"rag",name:"Document RAG"},{id:"agent",name:"Tool Agent"}],endpoints:{a2a_tasks:"/v1/a2a/tasks",mcp:"/mcp"}},200,{"X-Request-Id":reqId});}
    if(request.method==="GET"&&path==="/v1/auth/config"){return jsonRes(request,env,{sso:{configured:Boolean(env.SSO_ISSUER&&env.SSO_CLIENT_ID),issuer:env.SSO_ISSUER||null,authorization_endpoint:env.SSO_AUTHORIZATION_ENDPOINT||null,scopes:String(env.SSO_SCOPES||"openid profile email").split(" ")},passkey:{configured:Boolean(env.PASSKEY_RP_ID),rp_id:env.PASSKEY_RP_ID||null,rp_name:env.PASSKEY_RP_NAME||"ARIA",external_verifier:Boolean(env.PASSKEY_VERIFY_URL)},session_ttl_seconds:Number(env.SESSION_TTL_SECONDS||86400),note:"Provider client secret/redirect URI boss ko Cloudflare secrets mein set karna hoga."},200,{"X-Request-Id":reqId});}
    if(request.method==="GET"&&path==="/v1/auth/sso/start"){if(!env.SSO_AUTHORIZATION_ENDPOINT||!env.SSO_CLIENT_ID)return errRes(request,env,501,"SSO provider configured nahi hai","sso_not_configured",reqId);const state=crypto.randomUUID(),nonce=crypto.randomUUID();await storeJson(env,`sso-state:${state}`,{nonce,created_at:nowIso()},600);const redirectUri=url.searchParams.get("redirect_uri")||env.SSO_REDIRECT_URI||"";const authUrl=new URL(env.SSO_AUTHORIZATION_ENDPOINT);authUrl.searchParams.set("response_type","code");authUrl.searchParams.set("client_id",env.SSO_CLIENT_ID);authUrl.searchParams.set("redirect_uri",redirectUri);authUrl.searchParams.set("scope",env.SSO_SCOPES||"openid profile email");authUrl.searchParams.set("state",state);authUrl.searchParams.set("nonce",nonce);return jsonRes(request,env,{authorization_url:authUrl.toString(),state},200,{"X-Request-Id":reqId});}
    if((request.method==="GET"||request.method==="POST")&&path==="/v1/auth/sso/callback"){let code=url.searchParams.get("code"),state=url.searchParams.get("state");if(request.method==="POST"){try{const b=await request.clone().json();code=b.code||code;state=b.state||state;}catch{}}if(state){const saved=await readJson(env,`sso-state:${state}`,null);if(!saved)return errRes(request,env,400,"SSO state invalid/expired","bad_sso_state",reqId);await kvDelete(env,`sso-state:${state}`);}if(!code||!env.SSO_TOKEN_ENDPOINT||!env.SSO_CLIENT_ID||!env.SSO_CLIENT_SECRET)return errRes(request,env,501,"SSO code/token endpoint/client secret configured nahi","sso_not_configured",reqId);const tokenRes=await fetch(env.SSO_TOKEN_ENDPOINT,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"authorization_code",code,client_id:env.SSO_CLIENT_ID,client_secret:env.SSO_CLIENT_SECRET,redirect_uri:env.SSO_REDIRECT_URI||""})});if(!tokenRes.ok)return errRes(request,env,502,"SSO token exchange fail","sso_exchange_failed",reqId);const tokens=await tokenRes.json();const synthetic={id:"sso-user",scopes:String(env.SSO_DEFAULT_SCOPES||"chat,vision,rag,documents,memory").split(",").map(x=>x.trim()),master:false};const issued=await createSession(env,synthetic,{user_id:tokens.sub||"sso-user"});return jsonRes(request,env,{...issued,provider_tokens_received:Boolean(tokens.access_token),note:"Provider ID token signature/JWKS validation production mein provider ke mutabiq lazmi verify karen."},200,{"X-Request-Id":reqId});}
    if(request.method==="POST"&&path==="/v1/auth/passkey/options"){if(!env.PASSKEY_RP_ID)return errRes(request,env,501,"PASSKEY_RP_ID configured nahi","passkey_not_configured",reqId);const challenge=bytesToB64(crypto.getRandomValues(new Uint8Array(32)));await storeJson(env,`passkey-challenge:${challenge}`,{created_at:nowIso()},300);return jsonRes(request,env,{challenge,rp:{id:env.PASSKEY_RP_ID,name:env.PASSKEY_RP_NAME||"ARIA"},user_verification:"preferred",timeout:60000,note:"Browser WebAuthn credential bana/verify karke response /verify par bhejen."},200,{"X-Request-Id":reqId});}
    if(request.method==="POST"&&path==="/v1/auth/passkey/verify"){let b={};try{b=await request.clone().json();}catch{}if(!env.PASSKEY_VERIFY_URL)return errRes(request,env,501,"Passkey cryptographic verifier configured nahi; PASSKEY_VERIFY_URL external verifier set karen","passkey_verifier_required",reqId);const vr=await fetch(env.PASSKEY_VERIFY_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)});if(!vr.ok)return errRes(request,env,401,"Passkey verify fail","passkey_failed",reqId);const verified=await vr.json();const synthetic={id:verified.user_id||"passkey-user",scopes:String(env.PASSKEY_DEFAULT_SCOPES||"chat,vision,rag,documents,memory").split(",").map(x=>x.trim()),master:false};return jsonRes(request,env,await createSession(env,synthetic,{user_id:synthetic.id}),200,{"X-Request-Id":reqId});}
    if(request.method==="GET"&&(path==="/"||path==="/health")){
      return jsonRes(request,env,{ok:true,version:VERSION,service:"ARIA 13.0 GLOBAL — Multi-Brain + Vision + Voice + RAG + Enterprise Platform",deployment:deploymentInfo(request,env),enterprise:{sync:true,sso_ready:true,passkey_ready:true,prompt_firewall:true,observability:true,feature_flags:true,white_label:true,marketplace:true,compliance:true},ai_binding:Boolean(env.AI),auth_enabled:Boolean(env.ARIA_API_KEY||env.ARIA_API_KEY_2||env.CLIENT_KEYS_JSON),durable:{kv:Boolean(env.ARIA_KV),d1:Boolean(env.DB),vectorize:Boolean(env.VECTORIZE),queue:Boolean(env.JOB_QUEUE)},
        routing:{ordinary_fast:env.FAST_MODEL||MODEL_ALIASES["llama-3.1-8b"],urdu_and_reasoning:env.ROMAN_URDU_MODEL||MODEL_ALIASES["qwen3-30b"],coding:env.CODING_MODEL||MODEL_ALIASES["qwen-2.5-coder-32b"],strong_chat:env.STRONG_CHAT_MODEL||MODEL_ALIASES["llama-3.3-70b"],fallback:env.FALLBACK_MODEL||MODEL_ALIASES["llama-4-scout-17b"],vision_agent:env.AGENT_MODEL||env.VISION_MODEL||MODEL_ALIASES["aria-vision"],embeddings:env.EMBEDDING_MODEL||MODEL_ALIASES["aria-embed"],stt:env.STT_MODEL||MODEL_ALIASES["aria-stt"],tts:env.TTS_MODEL||MODEL_ALIASES["aria-tts"],image:env.IMAGE_MODEL||MODEL_ALIASES["aria-image"]},
        capabilities:{chat:true,roman_urdu:true,coding:true,vision:true,screenshot_agent:true,streaming:true,embeddings:true,transcription:true,speech:true,voice_websocket:true,image_generation:true,document_summary:true,ocr:true,rag:true,function_calling:true,agent_tools:true,memory_sessions:true,jobs_webhooks:true,prompt_versions:true,evals_ab:true,moderation:true,pii_redaction:true,translation:true,rerank:true,classification:true,billing_records:true,team_fleet:true,audit_backup:true,encrypted_sync:true,sso_passkey_ready:true,prompt_firewall:true,observability_otel:true,blue_green_canary:true,feature_flags:true,white_label_tenants:true,marketplace:true,compliance_dr:true,mcp:true,a2a:true,cloud_computer_protocol:true,code_sandbox_protocol:true,video_understanding:true,avatar_video_jobs:true,realtime_translation:true,digital_employees:true,iot:true,mobile_camera:true,synthetic_data:true,distillation:true,confidential_blobs:true,soc:true,data_analyst:true,education_legal_finance:true,accessibility:true,self_improvement:true,platform_clients:true,localization_20:true,offline_models:true,vm_simulation:true,feedback_learning:true,federated_aggregate:true,portable_bundle:true,mdm:true,soc2_evidence:true,bug_bounty:true,marketplace_community:true,onboarding:true,verticals:true,generation_3d_music_maps:true,predictive_maintenance:true,telemetry:true,workspace_dr:true,public_status:true,cache:true,budget_limits:true,per_client_keys:true,model_health_routing:true,max_payload_bytes:maxPayloadBytes(env)},
        endpoints:ENDPOINTS},200,{"Cache-Control":"public, max-age=60","X-Request-Id":reqId});
    }
    if(!ipAllowed(request,env))return errRes(request,env,403,"IP allowlist mein nahi hai","ip_not_allowed",reqId);
    const auth=await authenticate(request,env);
    if(!auth.ok)return errRes(request,env,401,auth.expired?"API key expire ho gayi hai":"Unauthorized: Invalid or missing API key","unauthorized",reqId);
    const scope=path.startsWith("/v1/admin")?"admin":scopeFor(path);
    if(!hasScope(auth,scope))return errRes(request,env,403,`Is key ko ${scope} scope nahi hai`,"insufficient_scope",reqId);
    const deploy=deploymentInfo(request,env);if(String(env.STRICT_VERSION_ROUTING||"false")==="true"&&deploy.requested_version&&deploy.requested_version!==VERSION)return errRes(request,env,409,`Requested version ${deploy.requested_version} is deployment par nahi hai`,"version_mismatch",reqId,{"X-ARIA-Version":VERSION,"X-ARIA-Deployment":deploy.deployment});
    if(path==="/v1/voice/stream"||path==="/v1/translate/stream")return handleVoiceStream(request,env,auth);
    if(!checkRateLimit(request,env))return errRes(request,env,429,"Rate limit exceeded","rate_limited",reqId,{"Retry-After":"5"});
    let rawText="",body={};
    const isMultipart=(request.headers.get("Content-Type")||"").includes("multipart/form-data");
    try{
      if(request.method==="POST"&&!isMultipart){rawText=await request.text();if(rawText.length>maxPayloadBytes(env))return errRes(request,env,413,"Payload too large","payload_too_large",reqId);body=rawText?JSON.parse(rawText):{};}
    }catch{return errRes(request,env,400,"Invalid JSON request body","invalid_json",reqId);}
    if(!(await verifyHmac(request,env,auth,rawText)))return errRes(request,env,401,"HMAC signature ghalat ya purana hai","bad_signature",reqId);
    const budget=await budgetCheck(env,auth,path,body);
    if(request.method==="POST"&&!budget.ok)return errRes(request,env,429,budget.reason,"budget_exceeded",reqId);
    const firewall=scanPromptFirewall(bodyTextForFirewall(body));const fwPolicy=await firewallPolicy(env);
    if(request.method==="POST"&&fwPolicy.mode==="block"&&firewall.score>=Number(fwPolicy.block_score||80)&&fwPolicy.paths.some(p=>path.includes(p))&&path!=="/v1/security/prompt-firewall"){await audit(env,auth,"prompt_firewall.block",{path,score:firewall.score,findings:firewall.findings});return errRes(request,env,403,"Prompt firewall ne request block ki","prompt_firewall_blocked",reqId,{"X-ARIA-Firewall-Score":String(firewall.score)});}
    const finish=async(response,model="")=>{const latency=Date.now()-started;await recordUsage(env,auth,path,model,response.status,latency,request.method==="POST"?budget.units:0);recordObservation({trace_id:traceId,request_id:reqId,method:request.method,path,status:response.status,client:auth.id,model,latency_ms:latency,started_at:new Date(started).toISOString(),ended_at:nowIso(),deployment:deploy});try{const headers=new Headers(response.headers);headers.set("X-ARIA-Version",VERSION);headers.set("X-ARIA-Deployment",deploy.deployment);headers.set("X-ARIA-Slot",deploy.slot);headers.set("X-Trace-Id",traceId);headers.set("X-ARIA-Firewall-Score",String(firewall.score));return new Response(response.body,{status:response.status,statusText:response.statusText,headers});}catch{return response;}};
    try{
      if(request.method==="GET"&&path==="/v1/models"){
        const models=[{id:"auto",object:"model",owned_by:"aria-13-router",capabilities:["chat","vision","tools"]},{id:"aria-agent",object:"model",owned_by:"aria-13-router",cf_model:env.AGENT_MODEL||MODEL_ALIASES["aria-agent"],capabilities:["vision","screenshot_agent","json"]},...Object.entries(MODEL_ALIASES).map(([id,cf_model])=>({id,object:"model",owned_by:"cloudflare-workers-ai",cf_model}))];
        return finish(jsonRes(request,env,{object:"list",data:models},200,{"X-Request-Id":reqId}));
      }
      if(request.method==="GET"&&path==="/v1/usage"){
        const day=today();return finish(jsonRes(request,env,{ok:true,day,isolate_usage:USAGE,today_global:await readJson(env,`usage:${day}:global`,{requests:0,units:0}),today_client:await readJson(env,`usage:${day}:client:${auth.id}`,{requests:0,units:0}),model_health:Object.fromEntries(MODEL_HEALTH),durable:{kv:Boolean(env.ARIA_KV),d1:Boolean(env.DB)},note:"KV/D1 bind ho to durable; warna isolate memory restart par reset ho sakti hai. Asal neuron quota Cloudflare dashboard se confirm karen."},200,{"X-Request-Id":reqId}));
      }
      if(request.method==="POST"&&["/v1/chat/completions","/api/chat","/v1/vision","/api/vision"].includes(path)){
        if(!env.AI)return errRes(request,env,500,"Workers AI binding AI configured nahi","missing_ai_binding",reqId);
        const result=await runChat(env,body,path);
        if(result.stream)return finish(new Response(result.stream,{headers:{"Content-Type":"text/event-stream","X-Request-Id":reqId,"X-Model-Used":result.model,...corsHeaders(request,env)}}),result.model);
        return finish(chatResponse(request,env,path,result,reqId),result.model);
      }
      if(request.method==="POST"&&(path==="/v1/embeddings"||path==="/api/embeddings")){
        const inputs=Array.isArray(body.input)?body.input.map(String):[String(body.input||body.text||"")];if(!inputs[0])return errRes(request,env,400,"input lazmi hai","missing_input",reqId);
        const cacheKey=await sha256Hex(JSON.stringify({inputs,model:body.model}));const hit=body.cache===false?null:await cacheGet(env,cacheKey);
        if(hit)return finish(jsonRes(request,env,hit,200,{"X-ARIA-Cache":"HIT","X-Request-Id":reqId}),hit.model);
        const{model,vectors}=await embedTexts(env,inputs,body.model);const out={object:"list",model,data:vectors.map((embedding,index)=>({object:"embedding",index,embedding})),usage:{prompt_tokens:0,total_tokens:0}};
        await cachePut(env,cacheKey,out,Number(env.CACHE_TTL_SECONDS||3600));return finish(jsonRes(request,env,out,200,{"X-ARIA-Cache":"MISS","X-Request-Id":reqId}),model);
      }
      if(request.method==="POST"&&path==="/v1/audio/transcriptions"){
        let audioBytes=null,language=body.language||"ur",modelReq=body.model;
        if(isMultipart){const form=await request.formData();const file=form.get("file")||form.get("audio");language=form.get("language")||language;modelReq=form.get("model")||modelReq;if(file&&typeof file.arrayBuffer==="function")audioBytes=new Uint8Array(await file.arrayBuffer());}
        else if(body.audio_base64||body.audio)audioBytes=b64ToBytes(body.audio_base64||body.audio);
        if(!audioBytes?.length)return errRes(request,env,400,"multipart file ya audio_base64 lazmi hai","missing_audio",reqId);
        const model=modelReq&&String(modelReq).startsWith("@cf/")?modelReq:(env.STT_MODEL||MODEL_ALIASES["aria-stt"]);
        const result=await runModel(env,model,{audio:[...audioBytes]},90000);
        return finish(jsonRes(request,env,{text:result?.text||result?.result?.text||"",language,model},200,{"X-Request-Id":reqId}),model);
      }
      if(request.method==="POST"&&path==="/v1/audio/speech"){
        const text=String(body.input||body.text||"");if(!text)return errRes(request,env,400,"input/text lazmi hai","missing_text",reqId);
        const model=env.TTS_MODEL||MODEL_ALIASES["aria-tts"];const result=await runModel(env,model,{prompt:text,lang:body.lang||body.language||"ur"},90000);
        let audio64=result?.audio||result?.result?.audio||null,contentType="audio/mpeg";
        if(!audio64&&result instanceof ArrayBuffer)audio64=bytesToB64(new Uint8Array(result));
        if(!audio64&&result?.body)audio64=null;
        return finish(jsonRes(request,env,{audio_base64:audio64,content_type:contentType,model,note:audio64?"":"TTS model ne audio_base64 nahi diya; live model response format check karen."},audio64?200:502,{"X-Request-Id":reqId}),model);
      }
      if(request.method==="POST"&&path==="/v1/images/generations"){
        const prompt=String(body.prompt||"");if(!prompt)return errRes(request,env,400,"prompt lazmi hai","missing_prompt",reqId);
        const model=body.model&&String(body.model).startsWith("@cf/")?body.model:(env.IMAGE_MODEL||MODEL_ALIASES["aria-image"]);
        const result=await runModel(env,model,{prompt,steps:Math.max(1,Math.min(8,Number(body.steps||4)))},90000);
        let image64=result?.image||result?.result?.image||null;if(!image64&&result instanceof ArrayBuffer)image64=bytesToB64(new Uint8Array(result));
        return finish(jsonRes(request,env,{created:Math.floor(Date.now()/1000),model,data:[{b64_json:image64}]},image64?200:502,{"X-Request-Id":reqId}),model);
      }
      if(request.method==="POST"&&path==="/v1/documents/summarize"){
        const text=String(body.text||body.document||"");if(!text)return errRes(request,env,400,"text lazmi hai","missing_text",reqId);
        const lang=body.language==="urdu"?"Urdu script":body.language==="english"?"English":"Roman Urdu";
        const result=await runChat(env,{model:body.model||"auto",temperature:0.2,prompt_profile:body.language==="roman_urdu"?"roman_urdu":undefined,messages:[{role:"system",content:`Document ko ${lang} mein saaf summary do: main points, numbers, action items.`},{role:"user",content:text.slice(0,60000)}]});
        return finish(jsonRes(request,env,{summary:result.text,model:result.model,cached:result.cached},200,{"X-Request-Id":reqId}),result.model);
      }
      if(request.method==="POST"&&path==="/v1/documents/ocr"){
        if(body.pdf_text||body.text)return finish(jsonRes(request,env,{text:String(body.pdf_text||body.text),source:"provided_text"},200,{"X-Request-Id":reqId}));
        if(body.pdf_base64){const text=extractPdfTextBestEffort(b64ToBytes(body.pdf_base64));if(text)return finish(jsonRes(request,env,{text,source:"pdf_text_layer_best_effort"},200,{"X-Request-Id":reqId}));
          return errRes(request,env,422,"PDF ka text layer nahi mila. Scanned PDF ko pehle pages ki images bana kar image_base64 bhejen, ya client-side pdf_text bhejen.","pdf_text_not_found",reqId);}
        const image=normalizeImageData(body.image_base64||body.image);if(!image)return errRes(request,env,400,"image_base64, pdf_base64 ya pdf_text lazmi hai","missing_document",reqId);
        const result=await runChat(env,{model:"aria-agent",temperature:0,messages:[{role:"user",content:[{type:"text",text:"Is image/document ka tamam text OCR karke bilkul waisa hi likho. Table ho to markdown table banao."},{type:"image_url",image_url:{url:image}}]}]},"/v1/vision");
        return finish(jsonRes(request,env,{text:result.text,model:result.model},200,{"X-Request-Id":reqId}),result.model);
      }
      if(request.method==="POST"&&path==="/v1/rag/ingest"){const out=await ragIngest(env,auth,body);await audit(env,auth,"rag.ingest",{document_id:out.document_id});return finish(jsonRes(request,env,out,200,{"X-Request-Id":reqId}));}
      if(request.method==="POST"&&path==="/v1/rag/query"){const out=await ragQuery(env,auth,body);return finish(jsonRes(request,env,out,200,{"X-Request-Id":reqId}));}
      if(request.method==="POST"&&path==="/v1/agent/run"){
        const tools=Array.isArray(body.tools)?body.tools:[];const messages=body.messages||[{role:"user",content:String(body.task||body.prompt||"")}];
        if(body.tool_results)messages.push({role:"user",content:`TOOL RESULTS:\n${JSON.stringify(body.tool_results)}\nAb agla step ya final jawab do.`});
        const system=`You are ARIA agent planner. Available client tools: ${JSON.stringify(tools)}. Server tools execute nahi karta. Return ONLY JSON: {"status":"tool_call|final","tool_calls":[{"name":"...","arguments":{}}],"final":"...","step":${Number(body.step||1)}}. Agar tool chahiye to status tool_call, warna final.`;
        const result=await runChat(env,{model:body.model||"auto",temperature:0.1,json:true,messages:[{role:"system",content:system},...messages]});
        let parsed;try{parsed=JSON.parse(result.text);}catch{parsed={status:"final",final:result.text,tool_calls:[]};}
        return finish(jsonRes(request,env,{...parsed,model:result.model,protocol:"Tool execute karke tool_results ke saath dobara /v1/agent/run call karen.",max_steps:Math.min(20,Number(body.max_steps||10))},200,{"X-Request-Id":reqId}),result.model);
      }
      // Memory sessions
      if(path.startsWith("/v1/memory/sessions")){
        const parts=path.split("/").filter(Boolean);const sessionId=parts[3]||body.session_id||url.searchParams.get("session_id");
        if(request.method==="POST"&&!sessionId){const id=crypto.randomUUID();const session={id,user_id:body.user_id||auth.id,title:body.title||"Chat",messages:body.messages||[],created_at:new Date().toISOString(),updated_at:new Date().toISOString()};await storeJson(env,`memory:${auth.id}:${id}`,session,86400*180);return finish(jsonRes(request,env,session,201,{"X-Request-Id":reqId}));}
        if(request.method==="GET"&&!sessionId){const keys=await kvList(env,`memory:${auth.id}:`);const sessions=[];for(const k of keys.slice(0,100)){const s=await readJson(env,k,null);if(s)sessions.push({id:s.id,title:s.title,updated_at:s.updated_at,messages:s.messages?.length||0});}return finish(jsonRes(request,env,{sessions,durable:Boolean(env.ARIA_KV)},200,{"X-Request-Id":reqId}));}
        const key=`memory:${auth.id}:${sessionId}`;const session=await readJson(env,key,null);if(!session)return errRes(request,env,404,"Session nahi mili","session_not_found",reqId);
        if(request.method==="GET")return finish(jsonRes(request,env,session,200,{"X-Request-Id":reqId}));
        if(request.method==="DELETE"){await kvDelete(env,key);return finish(jsonRes(request,env,{deleted:true,id:sessionId},200,{"X-Request-Id":reqId}));}
        if(request.method==="POST"){if(body.message)session.messages.push(body.message);if(Array.isArray(body.messages))session.messages.push(...body.messages);session.messages=session.messages.slice(-100);session.updated_at=new Date().toISOString();
          if(body.reply){const chat=await runChat(env,{model:body.model||"auto",messages:session.messages,prompt_profile:body.prompt_profile});session.messages.push({role:"assistant",content:chat.text});await storeJson(env,key,session,86400*180);return finish(jsonRes(request,env,{session,reply:chat.text,model:chat.model},200,{"X-Request-Id":reqId}),chat.model);}
          await storeJson(env,key,session,86400*180);return finish(jsonRes(request,env,session,200,{"X-Request-Id":reqId}));}
      }
      // Jobs
      if(path.startsWith("/v1/jobs")){
        const parts=path.split("/").filter(Boolean);const jobId=parts[2];
        if(request.method==="POST"&&!jobId){const job={id:crypto.randomUUID(),type:body.type||"chat",payload:body.payload||body,webhook_url:body.webhook_url||"",owner:auth.id,status:"queued",created_at:new Date().toISOString(),updated_at:new Date().toISOString()};await storeJson(env,`job:${job.id}`,job,86400*30);
          if(env.JOB_QUEUE){try{await env.JOB_QUEUE.send({job_id:job.id});job.queued_via="cloudflare_queue";}catch{}}
          if(ctx?.waitUntil)ctx.waitUntil(processJob(env,job));else processJob(env,job);
          await audit(env,auth,"job.create",{id:job.id,type:job.type});return finish(jsonRes(request,env,job,202,{"X-Request-Id":reqId}));}
        if(request.method==="GET"&&jobId){const job=await readJson(env,`job:${jobId}`,null);if(!job||(!auth.master&&job.owner!==auth.id))return errRes(request,env,404,"Job nahi mili","job_not_found",reqId);return finish(jsonRes(request,env,job,200,{"X-Request-Id":reqId}));}
        if(request.method==="GET"){const keys=await kvList(env,"job:");const jobs=[];for(const k of keys.slice(0,100)){const j=await readJson(env,k,null);if(j&&(auth.master||j.owner===auth.id))jobs.push({id:j.id,type:j.type,status:j.status,created_at:j.created_at});}return finish(jsonRes(request,env,{jobs},200,{"X-Request-Id":reqId}));}
      }
      // Prompts + evals
      if(path.startsWith("/v1/prompts")){
        if(request.method==="POST"){const name=String(body.name||"default"),version=String(body.version||Date.now());const rec={name,version,template:String(body.template||body.prompt||""),profile:body.profile||"",created_at:new Date().toISOString(),owner:auth.id};await storeJson(env,`prompt:${name}:${version}`,rec);await storeJson(env,`prompt:${name}:latest`,rec);return finish(jsonRes(request,env,rec,201,{"X-Request-Id":reqId}));}
        if(request.method==="GET"){const name=url.searchParams.get("name");if(name){const rec=await readJson(env,`prompt:${name}:${url.searchParams.get("version")||"latest"}`,null);return rec?finish(jsonRes(request,env,rec,200,{"X-Request-Id":reqId})):errRes(request,env,404,"Prompt nahi mila","prompt_not_found",reqId);}
          const keys=await kvList(env,"prompt:");return finish(jsonRes(request,env,{prompts:keys},200,{"X-Request-Id":reqId}));}
      }
      if(request.method==="POST"&&path==="/v1/evals/run"){
        const cases=Array.isArray(body.cases)?body.cases:[];const variants=Array.isArray(body.variants)?body.variants:[{name:"A",prompt:body.prompt_a||""},{name:"B",prompt:body.prompt_b||""}];const results=[];
        for(const variant of variants){let score=0;const outputs=[];for(const c of cases.slice(0,20)){const chat=await runChat(env,{model:variant.model||body.model||"auto",temperature:0.1,messages:[{role:"system",content:variant.prompt||""},{role:"user",content:String(c.input||c.question||"")}]});const expected=String(c.expected_contains||"").toLowerCase();const ok=!expected||chat.text.toLowerCase().includes(expected);if(ok)score++;outputs.push({input:c.input,output:chat.text,pass:ok});}results.push({variant:variant.name,score,total:cases.length,outputs});}
        return finish(jsonRes(request,env,{results,winner:results.sort((a,b)=>b.score-a.score)[0]?.variant||null},200,{"X-Request-Id":reqId}));
      }
      if(request.method==="POST"&&path==="/v1/evals/ab"){
        const bucket=parseInt((await sha256Hex(String(body.user_id||auth.id)+String(body.experiment||"default"))).slice(0,8),16)%100;
        return finish(jsonRes(request,env,{experiment:body.experiment||"default",bucket,variant:bucket<Number(body.split_percent||50)?"A":"B"},200,{"X-Request-Id":reqId}));
      }
      if(request.method==="POST"&&path==="/v1/moderation"){const text=String(body.input||body.text||"");const local=moderationHeuristic(text);let ai=null;
        if(body.ai!==false&&text){try{const chat=await runChat(env,{temperature:0,json:true,messages:[{role:"system",content:'Moderation JSON do: {"flagged":false,"categories":[],"reason":""}'},{role:"user",content:text}]});ai=JSON.parse(chat.text);}catch{}}
        return finish(jsonRes(request,env,{flagged:Boolean(local.flagged||ai?.flagged),categories:[...new Set([...(local.categories||[]),...(ai?.categories||[])])],reason:ai?.reason||"",local},200,{"X-Request-Id":reqId}));}
      if(request.method==="POST"&&path==="/v1/pii/redact"){return finish(jsonRes(request,env,redactPii(body.text||body.input||""),200,{"X-Request-Id":reqId}));}
      if(request.method==="POST"&&path==="/v1/translate"){const result=await runChat(env,{model:body.model||"auto",temperature:0.1,messages:[{role:"system",content:`Translate accurately to ${body.target_language||"Roman Urdu"}. Sirf translation do.`},{role:"user",content:String(body.text||"")}]});return finish(jsonRes(request,env,{translation:result.text,model:result.model},200,{"X-Request-Id":reqId}),result.model);}
      if(request.method==="POST"&&path==="/v1/rerank"){
        const query=String(body.query||""),docs=Array.isArray(body.documents)?body.documents.map(String):[];if(!query||!docs.length)return errRes(request,env,400,"query aur documents lazmi hain","missing_rerank_input",reqId);
        const{model,vectors}=await embedTexts(env,[query,...docs],body.embedding_model);const ranked=docs.map((text,index)=>({index,text,score:cosine(vectors[0],vectors[index+1])})).sort((a,b)=>b.score-a.score).slice(0,Number(body.top_n||docs.length));
        return finish(jsonRes(request,env,{results:ranked,model},200,{"X-Request-Id":reqId}),model);
      }
      if(request.method==="POST"&&path==="/v1/classify"){
        const labels=Array.isArray(body.labels)?body.labels:["general","coding","business","video","support"];
        const result=await runChat(env,{temperature:0,json:true,messages:[{role:"system",content:`Classify into one label from ${JSON.stringify(labels)}. JSON: {"label":"...","confidence":0.9,"reason":"..."}`},{role:"user",content:String(body.text||body.input||"")} ]});
        let parsed;try{parsed=JSON.parse(result.text);}catch{parsed={label:labels[0],confidence:0.5,reason:result.text};}
        return finish(jsonRes(request,env,{...parsed,model:result.model},200,{"X-Request-Id":reqId}),result.model);
      }
      // Billing
      if(request.method==="GET"&&path==="/v1/billing/plans"){return finish(jsonRes(request,env,{plans:[{id:"free",name:"Free",daily_requests:100,price_pkr:0},{id:"pro",name:"Pro",daily_requests:5000,price_pkr:Number(env.PLAN_PRO_PRICE_PKR||2999)},{id:"business",name:"Business",daily_requests:50000,price_pkr:Number(env.PLAN_BUSINESS_PRICE_PKR||9999)}],payment_provider_configured:Boolean(env.PAYMENT_PROVIDER_URL)},200,{"X-Request-Id":reqId}));}
      if(path.startsWith("/v1/billing/invoices")){
        if(request.method==="POST"){if(!auth.master)return errRes(request,env,403,"Invoice sirf admin bana sakta hai","admin_required",reqId);const inv={id:body.id||`inv-${Date.now()}`,client_id:body.client_id||auth.id,plan:body.plan||"pro",amount_pkr:Number(body.amount_pkr||0),status:body.status||"unpaid",created_at:new Date().toISOString()};await storeJson(env,`invoice:${inv.id}`,inv);await audit(env,auth,"invoice.create",inv);return finish(jsonRes(request,env,inv,201,{"X-Request-Id":reqId}));}
        if(request.method==="GET"){const keys=await kvList(env,"invoice:");const invoices=[];for(const k of keys){const inv=await readJson(env,k,null);if(inv&&(auth.master||inv.client_id===auth.id))invoices.push(inv);}return finish(jsonRes(request,env,{invoices},200,{"X-Request-Id":reqId}));}
      }
      if(request.method==="POST"&&path==="/v1/billing/checkout"){
        if(!env.PAYMENT_PROVIDER_URL)return finish(jsonRes(request,env,{ok:false,code:"payment_provider_not_configured",message:"Boss ko pehle payment provider account/API connect karna hoga. Invoice record ban sakta hai, asal payment abhi nahi."},501,{"X-Request-Id":reqId}));
        return finish(jsonRes(request,env,{checkout_url:env.PAYMENT_PROVIDER_URL,plan:body.plan||"pro",client_id:auth.id},200,{"X-Request-Id":reqId}));
      }
      if(request.method==="POST"&&path==="/v1/billing/webhook"){const id=`pay-${Date.now()}`;await storeJson(env,`payment-event:${id}`,{id,received_at:new Date().toISOString(),payload:body});await audit(env,auth,"billing.webhook",{id});return finish(jsonRes(request,env,{received:true,id},200,{"X-Request-Id":reqId}));}
      // Feedback / dataset
      if(request.method==="POST"&&path==="/v1/feedback"){const rec={id:crypto.randomUUID(),client:auth.id,prompt:body.prompt||"",response:body.response||"",rating:body.rating||null,correction:body.correction||"",language:body.language||"roman_urdu",created_at:new Date().toISOString()};await storeJson(env,`feedback:${rec.id}`,rec);return finish(jsonRes(request,env,{ok:true,id:rec.id,note:"Ye feedback dataset hai, model fine-tune nahi hua."},201,{"X-Request-Id":reqId}));}
      if(request.method==="GET"&&path==="/v1/feedback/export"){if(!auth.master)return errRes(request,env,403,"Export sirf admin","admin_required",reqId);const keys=await kvList(env,"feedback:");const lines=[];for(const k of keys){const r=await readJson(env,k,null);if(r)lines.push(JSON.stringify({messages:[{role:"user",content:r.prompt},{role:"assistant",content:r.correction||r.response}],rating:r.rating,language:r.language}));}
        return finish(new Response(lines.join("\n"),{headers:{"Content-Type":"application/x-ndjson","Content-Disposition":"attachment; filename=aria-roman-urdu-dataset.jsonl",...corsHeaders(request,env)}}));}
      // Team / fleet
      if(path.startsWith("/v1/team/devices")){
        if(request.method==="POST"){const device={id:body.device_id||crypto.randomUUID(),name:body.name||"Device",owner:auth.id,role:body.role||"member",permissions:body.permissions||["agent"],status:"online",last_seen:new Date().toISOString()};await storeJson(env,`device:${device.id}`,device);await audit(env,auth,"device.register",{id:device.id});return finish(jsonRes(request,env,device,201,{"X-Request-Id":reqId}));}
        if(request.method==="GET"){const keys=await kvList(env,"device:");const devices=[];for(const k of keys){const d=await readJson(env,k,null);if(d&&(auth.master||d.owner===auth.id))devices.push(d);}return finish(jsonRes(request,env,{devices},200,{"X-Request-Id":reqId}));}
      }
      if(request.method==="GET"&&path==="/v1/team/roles"){return finish(jsonRes(request,env,{roles:{admin:["*"],member:["chat","vision","agent","memory","jobs"],viewer:["chat","usage"],client:["chat","rag","documents"]}},200,{"X-Request-Id":reqId}));}




      // ---- Global v13 ----
      if(path.startsWith("/v1/platforms/")){
        if(request.method==="GET"&&path.endsWith("/clients"))return finish(jsonRes(request,env,{clients:PLATFORM_CLIENTS,registered:await listRecords(env,"platform:client:",auth)},200,{"X-Request-Id":reqId}));
        if(request.method==="POST"&&path.endsWith("/clients")){const rec={id:safeId(body.id||body.platform),owner:auth.id,platform:body.platform||body.id,version:body.version||"",status:body.status||"registered",config:body.config||{},updated_at:nowIso()};await storeJson(env,`platform:client:${auth.id}:${rec.id}`,rec);return finish(jsonRes(request,env,rec,201,{"X-Request-Id":reqId}));}
        if(path.endsWith("/plugins")){if(request.method==="GET")return finish(jsonRes(request,env,{plugins:await listRecords(env,"platform:plugin:",null)},200,{"X-Request-Id":reqId}));if(request.method==="POST"){if(!auth.master)return errRes(request,env,403,"Plugin registry sirf admin","admin_required",reqId);const rec={id:safeId(body.id||body.name),name:body.name||"Plugin",platforms:body.platforms||[],version:body.version||"1.0.0",manifest:body.manifest||{},status:body.status||"listed",created_at:nowIso()};await storeJson(env,`platform:plugin:${rec.id}`,rec);return finish(jsonRes(request,env,rec,201,{"X-Request-Id":reqId}));}}
      }
      if(path.startsWith("/v1/localization/")){
        if(request.method==="GET"&&path.endsWith("/languages"))return finish(jsonRes(request,env,{count:LANGUAGES.length,languages:LANGUAGES,urdu_font:"Noto Nastaliq Urdu"},200,{"X-Request-Id":reqId}));
        if(request.method==="POST"&&path.endsWith("/translate")){const target=LANGUAGES.find(l=>l.code===body.target_language)||{name:body.target_language||"Roman Urdu"};const strings=body.strings&&typeof body.strings==="object"?body.strings:null;const prompt=strings?`In UI strings ko ${target.name} mein translate karke sirf JSON object do, keys same rakho:\n${JSON.stringify(strings)}`:String(body.text||"");const out=await domainChat(env,{...body,prompt,temperature:0.1},`Translate accurately to ${target.name}. UI labels short rakho.`);let translated=out.text;if(strings){try{translated=JSON.parse(out.text);}catch{}}return finish(jsonRes(request,env,{target_language:target,translated,model:out.model},200,{"X-Request-Id":reqId}),out.model);}
      }
      if(path==="/v1/offline/models"){
        const defaults=[{id:"aria-offline-small",runtime:"ollama/llama.cpp",size:"small",capabilities:["chat","roman_urdu"],download_url:env.OFFLINE_MODEL_URL||null},{id:"aria-offline-vision",runtime:"on-device-vision",size:"medium",capabilities:["vision","ocr"],download_url:null}];
        if(request.method==="GET")return finish(jsonRes(request,env,{models:[...defaults,...await listRecords(env,"offline:model:",null)],note:"Model files/device runtime alag se install hoga; registry metadata yahan hai."},200,{"X-Request-Id":reqId}));
        if(request.method==="POST"){if(!auth.master)return errRes(request,env,403,"Offline model registry sirf admin","admin_required",reqId);const rec={id:safeId(body.id||body.name),name:body.name||"Offline Model",runtime:body.runtime||"",size:body.size||"",capabilities:body.capabilities||[],download_url:body.download_url||null,checksum:body.checksum||null,created_at:nowIso()};await storeJson(env,`offline:model:${rec.id}`,rec);return finish(jsonRes(request,env,rec,201,{"X-Request-Id":reqId}));}
      }
      if(request.method==="POST"&&path==="/v1/vm/simulations"){const job=await createExternalJob(env,auth,"vm_simulation",body,"isolated-vm-runner");return finish(jsonRes(request,env,{...job,poll:`/v1/jobs/${job.id}`,safety:"Simulation isolated VM mein hogi; asal laptop direct change nahi hoga."},202,{"X-Request-Id":reqId}));}
      if(request.method==="GET"&&path==="/v1/feedback/learning"){const feedback=await listRecords(env,"feedback:",auth.master?null:auth,1000);const ratings=feedback.map(f=>Number(f.rating)).filter(Number.isFinite);return finish(jsonRes(request,env,{total:feedback.length,avg_rating:ratings.length?ratings.reduce((a,b)=>a+b,0)/ratings.length:null,corrections:feedback.filter(f=>f.correction).length,learning_actions:["Corrections ko review karke prompt profile update karen","Low rating cases eval set mein dalen","Approved examples distillation dataset mein export karen"],model_retrained:false},200,{"X-Request-Id":reqId}));}
      if(request.method==="POST"&&path==="/v1/federated/aggregate"){const updates=Array.isArray(body.updates)?body.updates:[];if(!updates.length)return errRes(request,env,400,"updates array lazmi hai","missing_updates",reqId);const totals={},counts={};for(const u of updates)for(const[k,v]of Object.entries(u.metrics||u))if(Number.isFinite(Number(v))){totals[k]=(totals[k]||0)+Number(v);counts[k]=(counts[k]||0)+1;}const aggregate=Object.fromEntries(Object.keys(totals).map(k=>[k,totals[k]/counts[k]]));const rec={id:crypto.randomUUID(),owner:auth.id,clients:updates.length,aggregate,created_at:nowIso(),raw_data_stored:false};await storeJson(env,`federated:${rec.id}`,rec,86400*90);return finish(jsonRes(request,env,rec,201,{"X-Request-Id":reqId}));}
      if(request.method==="GET"&&path==="/v1/portable/manifest"){return finish(jsonRes(request,env,{name:"aria-portable-bundle",version:VERSION,offline_ready:Boolean(env.OFFLINE_MODEL_URL),files:["src/index.js","wrangler.toml","README.md","sdk/javascript/aria.js","sdk/python/aria.py","sdk/php-laravel/AriaClient.php"],endpoints:ENDPOINTS,requirements:["Cloudflare Workers AI binding","ARIA_API_KEY secret","Optional KV/D1/Vectorize bindings"],note:"Bundle manifest hai; asal offline model/device package alag release se aayega."},200,{"X-Request-Id":reqId}));}
      if(path==="/v1/mdm/config"){if(request.method==="GET")return finish(jsonRes(request,env,await readJson(env,`mdm:${auth.id}`,{owner:auth.id,policies:{require_approval:true,allow_destructive:false,telemetry_opt_in:false},apps:[],updated_at:null}),200,{"X-Request-Id":reqId}));if(request.method==="PUT"||request.method==="POST"){if(!auth.master)return errRes(request,env,403,"MDM config sirf admin","admin_required",reqId);const cfg={owner:body.owner||auth.id,policies:{require_approval:true,allow_destructive:false,...(body.policies||{})},apps:body.apps||[],updated_at:nowIso()};await storeJson(env,`mdm:${cfg.owner}`,cfg);await audit(env,auth,"mdm.config",cfg);return finish(jsonRes(request,env,cfg,200,{"X-Request-Id":reqId}));}}
      if(path==="/v1/compliance/soc2-evidence"){if(request.method==="GET")return finish(jsonRes(request,env,{evidence:await listRecords(env,"soc2:evidence:",auth),checklist:["Access control","Change management","Audit logs","Backup/DR","Incident response","Vendor review"],certified:false,note:"Evidence records hain; SOC 2 certification external auditor se hogi."},200,{"X-Request-Id":reqId}));if(request.method==="POST"){if(!auth.master)return errRes(request,env,403,"Evidence sirf admin","admin_required",reqId);const rec={id:crypto.randomUUID(),control:body.control||"general",title:body.title||"Evidence",url:body.url||"",owner:auth.id,created_at:nowIso()};await storeJson(env,`soc2:evidence:${rec.id}`,rec);return finish(jsonRes(request,env,rec,201,{"X-Request-Id":reqId}));}}
      if(path.startsWith("/v1/security/")&&(path.endsWith("/bug-bounty")||path.endsWith("/reports"))){
        if(request.method==="POST"){const rec={id:crypto.randomUUID(),owner:auth.id,title:String(body.title||"Security report").slice(0,200),severity:body.severity||"medium",description:String(body.description||"").slice(0,5000),status:"received",created_at:nowIso()};await storeJson(env,`security-report:${rec.id}`,rec);await audit(env,auth,"security.report",{id:rec.id,severity:rec.severity});return finish(jsonRes(request,env,{id:rec.id,status:rec.status,message:"Report mil gayi. Secret/password report mein na bhejen."},201,{"X-Request-Id":reqId}));}
        if(request.method==="GET"){if(!auth.master)return errRes(request,env,403,"Reports sirf admin","admin_required",reqId);return finish(jsonRes(request,env,{reports:await listRecords(env,"security-report:",null)},200,{"X-Request-Id":reqId}));}
      }
      if(path==="/v1/marketplace/community"){if(request.method==="GET")return finish(jsonRes(request,env,{posts:await listRecords(env,"marketplace:community:",null)},200,{"X-Request-Id":reqId}));if(request.method==="POST"){const post={id:crypto.randomUUID(),owner:auth.id,title:String(body.title||"Community post").slice(0,200),body:String(body.body||"").slice(0,3000),item_id:body.item_id||null,rating:body.rating||null,status:"published",created_at:nowIso()};await storeJson(env,`marketplace:community:${post.id}`,post);return finish(jsonRes(request,env,post,201,{"X-Request-Id":reqId}));}}
      if(path==="/v1/onboarding"){const steps=["api_key","test_health","first_chat","vision_test","rag_ingest","safety_review"];if(request.method==="GET")return finish(jsonRes(request,env,await readJson(env,`onboarding:${auth.id}`,{owner:auth.id,steps:steps.map(id=>({id,done:false})),percent:0}),200,{"X-Request-Id":reqId}));if(request.method==="POST"||request.method==="PUT"){const done=new Set(body.completed||[]);const rec={owner:auth.id,steps:steps.map(id=>({id,done:done.has(id)})),percent:Math.round(done.size/steps.length*100),updated_at:nowIso()};await storeJson(env,`onboarding:${auth.id}`,rec);return finish(jsonRes(request,env,rec,200,{"X-Request-Id":reqId}));}}
      if(path.startsWith("/v1/verticals/")){
        const vertical=path.split("/")[3];const systems={pos:"You are a POS/retail assistant. Sales, inventory aur receipt summary mein madad karo; payment khud process na karo.",school:"You are a school assistant. Students/teachers ke liye safe educational madad do.",clinic:"You are a clinic admin assistant. Diagnosis/treatment na do; appointment/record summary aur doctor referral wazeh rakho.",property:"You are a property assistant. Listing, rent aur client follow-up mein madad karo; legal/financial guarantee na do."};
        if(request.method==="POST"&&(body.prompt||body.question||body.task)){const out=await domainChat(env,body,systems[vertical]||"You are ARIA vertical assistant.");return finish(jsonRes(request,env,{vertical,...out},200,{"X-Request-Id":reqId}),out.model);}
        if(request.method==="POST"){const rec={id:crypto.randomUUID(),owner:auth.id,vertical,data:body,created_at:nowIso()};await storeJson(env,`vertical:${vertical}:${auth.id}:${rec.id}`,rec);return finish(jsonRes(request,env,rec,201,{"X-Request-Id":reqId}));}
        if(request.method==="GET")return finish(jsonRes(request,env,{vertical,records:await listRecords(env,`vertical:${vertical}:${auth.id}:`,auth)},200,{"X-Request-Id":reqId}));
      }
      if(request.method==="POST"&&["/v1/generation/3d/jobs","/v1/generation/music/jobs","/v1/maps/jobs"].includes(path)){const type=path.includes("/3d/")?"3d_generation":path.includes("music")?"music_generation":"maps_job";const job=await createExternalJob(env,auth,type,body,env.GENERATION_RUNNER_NAME||"external-generation-provider");return finish(jsonRes(request,env,{...job,poll:`/v1/jobs/${job.id}`,note:"3D/music/maps provider ya GPU runner boss ko connect karna hoga."},202,{"X-Request-Id":reqId}));}
      if(request.method==="POST"&&path==="/v1/maintenance/predict"){const readings=Array.isArray(body.readings)?body.readings:[];const alerts=[];for(const r of readings){if(Number(r.temperature)>85)alerts.push({metric:"temperature",value:r.temperature,risk:"high"});if(Number(r.disk_percent)>90)alerts.push({metric:"disk_percent",value:r.disk_percent,risk:"high"});if(Number(r.battery_health)<70&&r.battery_health!==undefined)alerts.push({metric:"battery_health",value:r.battery_health,risk:"medium"});if(Number(r.error_rate)>0.05)alerts.push({metric:"error_rate",value:r.error_rate,risk:"high"});}let insight=null;if(body.ai!==false&&readings.length){const out=await domainChat(env,{prompt:`Readings: ${JSON.stringify(readings.slice(0,50))}\nAlerts: ${JSON.stringify(alerts)}\nMaintenance risk aur next steps batao.`},"You are predictive maintenance analyst. Data se zyada claim na karo.");insight=out.text;}return finish(jsonRes(request,env,{risk:alerts.some(a=>a.risk==="high")?"high":alerts.length?"medium":"low",alerts,insight},200,{"X-Request-Id":reqId}));}
      if(path.startsWith("/v1/telemetry/")){
        const kind=path.endsWith("/battery")?"battery":"performance";
        if(request.method==="POST"){const rec={id:crypto.randomUUID(),owner:auth.id,kind,device_id:body.device_id||"",metrics:body.metrics||body,created_at:nowIso()};await storeJson(env,`telemetry:${kind}:${auth.id}:${rec.id}`,rec,86400*90);return finish(jsonRes(request,env,rec,201,{"X-Request-Id":reqId}));}
        if(request.method==="GET"){const records=await listRecords(env,`telemetry:${kind}:${auth.id}:`,auth,500);return finish(jsonRes(request,env,{kind,total:records.length,recent:records.slice(-50)},200,{"X-Request-Id":reqId}));}
      }
      if(path.startsWith("/v1/workspace/")){
        if(request.method==="GET"&&path.endsWith("/backup")){const records={};for(const prefix of BACKUP_PREFIXES)for(const k of await kvList(env,prefix))records[k]=await kvGet(env,k);return finish(jsonRes(request,env,{exported_at:nowIso(),version:VERSION,records},200,{"X-Request-Id":reqId}));}
        if(request.method==="POST"&&path.endsWith("/backup")){if(!auth.master)return errRes(request,env,403,"Workspace restore sirf admin","admin_required",reqId);let imported=0;for(const[k,v]of Object.entries(body.records||{}))if(BACKUP_PREFIXES.some(p=>k.startsWith(p))){await kvPut(env,k,String(v));imported++;}await audit(env,auth,"workspace.restore",{imported});return finish(jsonRes(request,env,{imported},200,{"X-Request-Id":reqId}));}
        if(request.method==="GET"&&path.endsWith("/dr"))return finish(jsonRes(request,env,{status:statusPayload(env),backup_endpoint:"/v1/workspace/backup",restore:"POST /v1/workspace/backup (admin)",durable:{kv:Boolean(env.ARIA_KV),d1:Boolean(env.DB)},note:"DR ke liye KV/D1 binding aur regular backup export lazmi hai."},200,{"X-Request-Id":reqId}));
      }
      if(request.method==="GET"&&path==="/v1/security/safety-policy"){return finish(jsonRes(request,env,{direct_destructive_actions:"blocked",blocked:["delete/format/wipe","shutdown/restart","factory reset","disable antivirus/firewall","registry/bootloader/partition changes"],approval_required:["code/cloud/sandbox execution","IoT actuation","install/deploy/publish/send/payment"],controls:{auth:true,scopes:true,rate_limit_per_min:Number(env.RATE_LIMIT_PER_MIN||120),budget:true,audit:true,prompt_firewall:true},protocol:"Risky job pending_approval status mein rahega; admin /v1/approvals/:id/approve kare to hi queued hoga."},200,{"X-Request-Id":reqId}));}
      if(path.startsWith("/v1/approvals")){
        const parts=path.split("/").filter(Boolean);const approvalId=parts[2],action=parts[3];
        if(request.method==="GET"&&!approvalId)return finish(jsonRes(request,env,{approvals:await listRecords(env,"approval:",auth,200)},200,{"X-Request-Id":reqId}));
        if(request.method==="POST"&&!approvalId){const safety=await requireApprovalIfRisky(env,auth,body.type||"manual",body.payload||body);return finish(jsonRes(request,env,safety,202,{"X-Request-Id":reqId}));}
        if(request.method==="POST"&&approvalId&&(action==="approve"||action==="reject")){if(!auth.master)return errRes(request,env,403,"Approval sirf admin/master de sakta hai","admin_required",reqId);const approval=await readJson(env,`approval:${approvalId}`,null);if(!approval)return errRes(request,env,404,"Approval nahi mili","approval_not_found",reqId);if(Date.parse(approval.expires_at)<Date.now())return errRes(request,env,410,"Approval expire ho gayi","approval_expired",reqId);approval.status=action==="approve"?"approved":"rejected";approval.decided_by=auth.id;approval.decided_at=nowIso();await storeJson(env,`approval:${approvalId}`,approval,86400);const jobs=await listRecords(env,"job:",null,500);for(const job of jobs)if(job.approval_id===approvalId&&job.status==="pending_approval"){job.status=action==="approve"?(job.external_runner_required?"queued_external":"queued"):"rejected";job.updated_at=nowIso();await storeJson(env,`job:${job.id}`,job,86400*30);}await audit(env,auth,"approval."+approval.status,{id:approvalId});return finish(jsonRes(request,env,approval,200,{"X-Request-Id":reqId}));}
      }
      if(request.method==="POST"&&/^\/v1\/jobs\/[^/]+\/approve$/.test(path)){if(!auth.master)return errRes(request,env,403,"Job approval sirf admin/master","admin_required",reqId);const jobId=path.split("/")[3];const job=await readJson(env,`job:${jobId}`,null);if(!job)return errRes(request,env,404,"Job nahi mili","job_not_found",reqId);if(job.approval_id){const approval=await readJson(env,`approval:${job.approval_id}`,null);if(approval){approval.status="approved";approval.decided_by=auth.id;approval.decided_at=nowIso();await storeJson(env,`approval:${job.approval_id}`,approval,86400);}}job.status=job.external_runner_required?"queued_external":"queued";job.updated_at=nowIso();await storeJson(env,`job:${job.id}`,job,86400*30);await audit(env,auth,"job.approve",{id:job.id});return finish(jsonRes(request,env,job,200,{"X-Request-Id":reqId}));}
      // ---- Frontier v12 ----
      if(request.method==="POST"&&(path==="/mcp"||path==="/v1/mcp")){
        const id=body.id??null,method=body.method||"",params=body.params||{};
        const rpc=(result,status=200)=>finish(jsonRes(request,env,{jsonrpc:"2.0",id,result},status,{"X-Request-Id":reqId}));
        const rpcErr=(code,message)=>finish(jsonRes(request,env,{jsonrpc:"2.0",id,error:{code,message}},200,{"X-Request-Id":reqId}));
        if(method==="initialize")return rpc({protocolVersion:params.protocolVersion||"2025-03-26",capabilities:{tools:{}},serverInfo:{name:"aria",version:VERSION}});
        if(method==="tools/list")return rpc({tools:MCP_TOOLS});
        if(method==="tools/call"){const name=params.name,args=params.arguments||{};let out;
          if(name==="aria.health")out={version:VERSION,deployment:deploy,endpoints:ENDPOINTS};
          else if(name==="aria.chat")out=await domainChat(env,args,"You are ARIA. Jawab saaf aur madadgar do.");
          else if(name==="aria.rag_query")out=await ragQuery(env,auth,args);
          else if(name==="aria.prompt_scan")out=scanPromptFirewall(args.text||"");
          else if(name==="aria.marketplace")out={items:await listRecords(env,"marketplace:item:",null)};
          else if(name==="aria.usage")out={usage:USAGE,model_health:Object.fromEntries(MODEL_HEALTH)};
          else return rpcErr(-32602,`Unknown tool: ${name}`);
          return rpc({content:[{type:"text",text:JSON.stringify(out)}],structuredContent:out,isError:false});}
        return rpcErr(-32601,`Method not found: ${method}`);
      }
      if(path.startsWith("/v1/a2a/tasks")){
        const parts=path.split("/").filter(Boolean);const taskId=parts[3];
        if(request.method==="POST"&&!taskId){const task={id:crypto.randomUUID(),context_id:body.context_id||crypto.randomUUID(),status:"submitted",owner:auth.id,message:body.message||{role:"user",parts:[{type:"text",text:body.task||body.prompt||""}]},artifacts:[],created_at:nowIso(),updated_at:nowIso()};await storeJson(env,`a2a:${task.id}`,task,86400*30);if(body.execute!==false){try{const prompt=task.message.parts?.map(p=>p.text||"").join("\n")||body.task||"";const chat=await domainChat(env,{prompt},"You are ARIA A2A agent. Task complete karke final jawab do.");task.status="completed";task.artifacts=[{type:"text",text:chat.text,model:chat.model}];}catch(e){task.status="failed";task.error=String(e.message||e);}task.updated_at=nowIso();await storeJson(env,`a2a:${task.id}`,task,86400*30);}return finish(jsonRes(request,env,task,201,{"X-Request-Id":reqId}));}
        if(request.method==="GET"&&taskId){const task=await readJson(env,`a2a:${taskId}`,null);if(!task||(!auth.master&&task.owner!==auth.id))return errRes(request,env,404,"A2A task nahi mili","task_not_found",reqId);return finish(jsonRes(request,env,task,200,{"X-Request-Id":reqId}));}
        if(request.method==="GET")return finish(jsonRes(request,env,{tasks:await listRecords(env,"a2a:",auth)},200,{"X-Request-Id":reqId}));
        if(request.method==="DELETE"&&taskId){const task=await readJson(env,`a2a:${taskId}`,null);if(task){task.status="canceled";task.updated_at=nowIso();await storeJson(env,`a2a:${taskId}`,task,86400*30);}return finish(jsonRes(request,env,{canceled:true,id:taskId},200,{"X-Request-Id":reqId}));}
      }
      if(request.method==="POST"&&path==="/v1/cloud-computer/jobs"){const job=await createExternalJob(env,auth,"cloud_computer",body,"cloud-computer-runner");return finish(jsonRes(request,env,{...job,protocol:{poll:`/v1/jobs/${job.id}`,runner_must:"VM/browser session create karke screenshots/actions report kare",safety:"Approval, audit aur emergency stop runner par lazmi"}},202,{"X-Request-Id":reqId}));}
      if(request.method==="POST"&&path==="/v1/sandbox/jobs"){const job=await createExternalJob(env,auth,"code_sandbox",body,"isolated-code-runner");return finish(jsonRes(request,env,{...job,protocol:{poll:`/v1/jobs/${job.id}`,runner_must:"Network/time/memory limited isolated container mein code chalaye",warning:"Worker ke andar arbitrary code execute nahi hota"}},202,{"X-Request-Id":reqId}));}
      if(request.method==="POST"&&path==="/v1/video/understand"){const frames=(body.frames||body.images||[]).slice(0,6);if(!frames.length&&!body.transcript)return errRes(request,env,400,"frames/images ya transcript lazmi hai","missing_video_input",reqId);const content=[{type:"text",text:`Video samjho. Sawal: ${body.question||"Summary, scenes, actions aur important text batao."}\nTranscript: ${String(body.transcript||"").slice(0,20000)}`},...frames.map(f=>({type:"image_url",image_url:{url:normalizeImageData(f)}}))];const result=await runChat(env,{model:"aria-agent",temperature:0.2,messages:[{role:"user",content}]},"/v1/vision");return finish(jsonRes(request,env,{understanding:result.text,frames_used:Math.min(frames.length,4),model:result.model,note:"Vision model aik call mein max 4 frames leta hai; lambi video ke keyframes bhejen."},200,{"X-Request-Id":reqId}),result.model);}
      if(request.method==="POST"&&(path==="/v1/avatar/jobs"||path==="/v1/video/jobs")){const type=path.includes("avatar")?"avatar_video":"video_generation";const job=await createExternalJob(env,auth,type,body,env.VIDEO_RUNNER_NAME||"external-video-renderer");return finish(jsonRes(request,env,{...job,poll:`/v1/jobs/${job.id}`,note:"Avatar/video render external GPU/runner se hoga; script/voice/image inputs payload mein rakhen."},202,{"X-Request-Id":reqId}));}
      if(request.method==="POST"&&path==="/v1/translate/realtime"){let text=String(body.text||"");if(!text&&body.audio_base64){const tr=await runModel(env,env.STT_MODEL||MODEL_ALIASES["aria-stt"],{audio:[...b64ToBytes(body.audio_base64)]},60000);text=tr?.text||tr?.result?.text||"";}if(!text)return errRes(request,env,400,"text ya audio_base64 lazmi hai","missing_text",reqId);const result=await domainChat(env,{prompt:text,temperature:0.1},`Translate accurately to ${body.target_language||"Roman Urdu"}. Sirf translation do.`);let audio64=null;if(body.speech){try{const tts=await runModel(env,env.TTS_MODEL||MODEL_ALIASES["aria-tts"],{prompt:result.text,lang:body.lang||"ur"},60000);audio64=tts?.audio||tts?.result?.audio||null;}catch{}}return finish(jsonRes(request,env,{source_text:text,translation:result.text,audio_base64:audio64,model:result.model,websocket:"/v1/translate/stream"},200,{"X-Request-Id":reqId}),result.model);}
      if(path.startsWith("/v1/digital-employees")){
        const parts=path.split("/").filter(Boolean);const id=safeId(parts[2]||body.id||"");
        if(request.method==="GET"&&parts[3]==="report"){const emp=await readJson(env,`digital-employee:${id}`,null);if(!emp)return errRes(request,env,404,"Digital employee nahi mila","not_found",reqId);const jobs=(await listRecords(env,"job:",auth,500)).filter(j=>j.payload?.employee_id===id);return finish(jsonRes(request,env,{employee:emp,jobs_total:jobs.length,completed:jobs.filter(j=>j.status==="completed").length,failed:jobs.filter(j=>j.status==="failed").length,recent:jobs.slice(-20)},200,{"X-Request-Id":reqId}));}
        if(request.method==="POST"||request.method==="PUT"){const emp={id:id||crypto.randomUUID(),owner:auth.id,name:String(body.name||"Digital Employee").slice(0,100),role:body.role||"assistant",skills:body.skills||[],schedule:body.schedule||null,permissions:body.permissions||["chat"],status:body.status||"active",created_at:body.created_at||nowIso(),updated_at:nowIso()};await storeJson(env,`digital-employee:${emp.id}`,emp);return finish(jsonRes(request,env,emp,201,{"X-Request-Id":reqId}));}
        if(request.method==="GET"&&parts[2]){const emp=await readJson(env,`digital-employee:${id}`,null);return emp?finish(jsonRes(request,env,emp,200,{"X-Request-Id":reqId})):errRes(request,env,404,"Digital employee nahi mila","not_found",reqId);}
        if(request.method==="GET")return finish(jsonRes(request,env,{employees:await listRecords(env,"digital-employee:",auth)},200,{"X-Request-Id":reqId}));
        if(request.method==="DELETE"){await kvDelete(env,`digital-employee:${id}`);return finish(jsonRes(request,env,{deleted:true,id},200,{"X-Request-Id":reqId}));}
      }
      if(path.startsWith("/v1/iot/")){
        if(request.method==="POST"&&path.endsWith("/devices")){const device={id:safeId(body.device_id||body.id),owner:auth.id,name:body.name||"IoT Device",type:body.type||"sensor",state:body.state||{},last_seen:nowIso(),created_at:nowIso()};await storeJson(env,`iot:device:${device.id}`,device);return finish(jsonRes(request,env,device,201,{"X-Request-Id":reqId}));}
        if(request.method==="GET"&&path.endsWith("/devices"))return finish(jsonRes(request,env,{devices:await listRecords(env,"iot:device:",auth)},200,{"X-Request-Id":reqId}));
        if(request.method==="POST"&&path.endsWith("/webhook")){const safety=await requireApprovalIfRisky(env,auth,"iot_command",body);if(safety.approval)return finish(jsonRes(request,env,{status:"pending_approval",approval:safety.approval,risk:safety.risk},202,{"X-Request-Id":reqId}));const event={id:crypto.randomUUID(),owner:auth.id,device_id:body.device_id||"",event:body.event||"telemetry",data:body.data||body,received_at:nowIso()};await storeJson(env,`iot:event:${event.id}`,event,86400*30);if(body.device_id){const device=await readJson(env,`iot:device:${safeId(body.device_id)}`,null);if(device){device.state={...device.state,...(body.state||body.data||{})};device.last_seen=nowIso();await storeJson(env,`iot:device:${device.id}`,device);}}return finish(jsonRes(request,env,{received:true,event},202,{"X-Request-Id":reqId}));}
      }
      if(request.method==="POST"&&path==="/v1/mobile/camera-task"){const image=normalizeImageData(body.image_base64||body.image);if(!image)return errRes(request,env,400,"image_base64 lazmi hai","missing_image",reqId);const result=await runChat(env,{model:"aria-agent",temperature:0.2,messages:[{role:"user",content:[{type:"text",text:`Mobile camera task: ${body.task||body.question||"Image samjho aur next steps batao."}`},{type:"image_url",image_url:{url:image}}]}]},"/v1/vision");return finish(jsonRes(request,env,{result:result.text,model:result.model},200,{"X-Request-Id":reqId}),result.model);}
      if(request.method==="POST"&&path==="/v1/synthetic-data"){const count=Math.max(1,Math.min(100,Number(body.count||10)));const result=await domainChat(env,{...body,temperature:0.7,prompt:`${count} synthetic records banao. Schema/topic: ${JSON.stringify(body.schema||body.topic||{})}. Sirf JSON array do, asal personal data bilkul nahi.`},"You generate safe synthetic data. Return only a JSON array.");let records;try{records=JSON.parse(result.text);}catch{records=result.text;}return finish(jsonRes(request,env,{records,count,model:result.model,synthetic:true},200,{"X-Request-Id":reqId}),result.model);}
      if(path.startsWith("/v1/distillation/")){
        if(request.method==="POST"&&path.endsWith("/datasets")){const rec={id:safeId(body.id||crypto.randomUUID()),owner:auth.id,name:body.name||"Dataset",examples:Array.isArray(body.examples)?body.examples.slice(0,1000):[],created_at:nowIso()};await storeJson(env,`dataset:${rec.id}`,rec);return finish(jsonRes(request,env,{id:rec.id,examples:rec.examples.length,note:"Dataset record hai; model distillation/training external pipeline se hogi."},201,{"X-Request-Id":reqId}));}
        if(request.method==="GET"&&path.endsWith("/datasets"))return finish(jsonRes(request,env,{datasets:(await listRecords(env,"dataset:",auth)).map(d=>({id:d.id,name:d.name,examples:d.examples?.length||0,created_at:d.created_at}))},200,{"X-Request-Id":reqId}));
        if(request.method==="GET"&&path.endsWith("/feedback-export")){if(!auth.master)return errRes(request,env,403,"Export sirf admin","admin_required",reqId);const keys=await kvList(env,"feedback:");const lines=[];for(const k of keys){const r=await readJson(env,k,null);if(r)lines.push(JSON.stringify({messages:[{role:"user",content:r.prompt},{role:"assistant",content:r.correction||r.response}],rating:r.rating,language:r.language}));}return finish(new Response(lines.join("\n"),{headers:{"Content-Type":"application/x-ndjson","Content-Disposition":"attachment; filename=aria-distillation-feedback.jsonl",...corsHeaders(request,env)}}));}
      }
      if(path.startsWith("/v1/confidential/")){
        const kind=path.includes("sessions")?"session":"blob";
        if(request.method==="POST"){if(!body.encrypted_blob||!(body.nonce||body.iv))return errRes(request,env,400,"encrypted_blob + nonce lazmi hai","encrypted_blob_required",reqId);const rec={id:safeId(body.id||crypto.randomUUID()),owner:auth.id,kind,encrypted_blob:String(body.encrypted_blob),nonce:body.nonce||body.iv,algorithm:body.algorithm||"client-side-encrypted",metadata:body.metadata||{},created_at:nowIso(),expires_at:body.expires_at||null,server_can_decrypt:false};await storeJson(env,`confidential:${kind}:${auth.id}:${rec.id}`,rec,body.ttl_seconds?Number(body.ttl_seconds):undefined);return finish(jsonRes(request,env,{id:rec.id,kind,server_can_decrypt:false},201,{"X-Request-Id":reqId}));}
        if(request.method==="GET"){const id=url.searchParams.get("id");if(id){const rec=await readJson(env,`confidential:${kind}:${auth.id}:${safeId(id)}`,null);return rec?finish(jsonRes(request,env,rec,200,{"X-Request-Id":reqId})):errRes(request,env,404,"Confidential record nahi mila","not_found",reqId);}return finish(jsonRes(request,env,{records:(await listRecords(env,`confidential:${kind}:${auth.id}:`,auth)).map(({encrypted_blob,...r})=>({...r,encrypted_blob_bytes:encrypted_blob?.length||0}))},200,{"X-Request-Id":reqId}));}
        if(request.method==="DELETE"){const id=safeId(body.id||url.searchParams.get("id"));await kvDelete(env,`confidential:${kind}:${auth.id}:${id}`);return finish(jsonRes(request,env,{deleted:true,id},200,{"X-Request-Id":reqId}));}
      }
      if(path.startsWith("/v1/soc/")){
        if(request.method==="POST"&&path.endsWith("/events")){const severity=String(body.severity||"medium").toLowerCase();const event={id:crypto.randomUUID(),owner:auth.id,source:body.source||"unknown",type:body.type||"event",severity,message:String(body.message||"").slice(0,1000),data:body.data||{},created_at:nowIso(),status:["high","critical"].includes(severity)?"alert":"logged"};await storeJson(env,`soc:event:${event.id}`,event,86400*180);if(event.status==="alert")await audit(env,auth,"soc.alert",event);return finish(jsonRes(request,env,event,201,{"X-Request-Id":reqId}));}
        if(request.method==="GET"&&path.endsWith("/events"))return finish(jsonRes(request,env,{events:await listRecords(env,"soc:event:",auth)},200,{"X-Request-Id":reqId}));
        if(request.method==="GET"&&path.endsWith("/alerts")){const events=await listRecords(env,"soc:event:",auth,500);return finish(jsonRes(request,env,{alerts:events.filter(e=>e.status==="alert")},200,{"X-Request-Id":reqId}));}
      }
      if(request.method==="POST"&&path==="/v1/data/analyze"){const rows=Array.isArray(body.rows)?body.rows:parseCsvRows(body.csv||body.text||"");if(!rows.length)return errRes(request,env,400,"rows array ya csv lazmi hai","missing_data",reqId);const stats=numericStats(rows);let insight=null;if(body.ai!==false){const r=await domainChat(env,{prompt:`Data stats: ${JSON.stringify(stats)}\nSample: ${JSON.stringify(rows.slice(0,10))}\nSawal: ${body.question||"Important insights aur anomalies batao."}`},"You are a careful data analyst. Numbers invent na karo.");insight=r.text;}return finish(jsonRes(request,env,{rows:rows.length,columns:Object.keys(rows[0]||{}),stats,insight},200,{"X-Request-Id":reqId}));}
      if(request.method==="POST"&&["/v1/education","/v1/legal","/v1/finance"].includes(path)){
        const systems={"/v1/education":"You are a patient teacher. Step-by-step samjhao, examples aur practice do. Roman Urdu preference ka khayal rakho.","/v1/legal":"You provide general legal information only, not a lawyer. Pakistani context, risks aur lawyer se mashwara wazeh likho.","/v1/finance":"You provide general finance education only, not personalized investment advice. Risk, assumptions aur numbers wazeh rakho."};
        const out=await domainChat(env,body,systems[path]);return finish(jsonRes(request,env,{...out,disclaimer:path==="/v1/education"?"Educational jawab hai.":"Ye general information hai, professional advice ka substitute nahi."},200,{"X-Request-Id":reqId}),out.model);
      }
      if(path.startsWith("/v1/accessibility/")){
        if(path.endsWith("/profile")){if(request.method==="POST"||request.method==="PUT"){const profile={owner:auth.id,language:body.language||"roman_urdu",font_scale:Number(body.font_scale||1),high_contrast:Boolean(body.high_contrast),screen_reader:Boolean(body.screen_reader),simple_language:Boolean(body.simple_language),captions:body.captions!==false,updated_at:nowIso()};await storeJson(env,`accessibility:${auth.id}`,profile);return finish(jsonRes(request,env,profile,200,{"X-Request-Id":reqId}));}if(request.method==="GET")return finish(jsonRes(request,env,await readJson(env,`accessibility:${auth.id}`,{language:"roman_urdu",font_scale:1,high_contrast:false,screen_reader:false,simple_language:false,captions:true}),200,{"X-Request-Id":reqId}));}
        if(request.method==="POST"&&path.endsWith("/transform")){const profile=await readJson(env,`accessibility:${auth.id}`,{});const out=await domainChat(env,{...body,prompt:body.text||body.prompt},`Accessibility transform: simple_language=${Boolean(body.simple_language||profile.simple_language)}, screen_reader=${Boolean(body.screen_reader||profile.screen_reader)}, language=${body.language||profile.language||"roman_urdu"}. Saaf headings/short sentences use karo.`);return finish(jsonRes(request,env,out,200,{"X-Request-Id":reqId}),out.model);}
      }
      if(request.method==="GET"&&path==="/v1/self-improvement/report"){const feedback=await listRecords(env,"feedback:",auth.master?null:auth,500);const ratings=feedback.map(f=>Number(f.rating)).filter(Number.isFinite);const report={generated_at:nowIso(),version:VERSION,usage:USAGE,model_health:Object.fromEntries(MODEL_HEALTH),feedback:{total:feedback.length,avg_rating:ratings.length?ratings.reduce((a,b)=>a+b,0)/ratings.length:null,corrections:feedback.filter(f=>f.correction).length},recommendations:["Low-rated/corrected feedback ko distillation dataset mein review karen","Slow/failing models ka cooldown aur fallback check karen","Prompt firewall blocks aur SOC alerts weekly review karen","Eval/A-B se prompt changes production se pehle test karen"]};await storeJson(env,`self-improvement:${Date.now()}`,report,86400*90);return finish(jsonRes(request,env,report,200,{"X-Request-Id":reqId}));}
      // ---- Enterprise v11 ----
      if(request.method==="POST"&&path==="/v1/auth/session"){const issued=await createSession(env,auth,body);await audit(env,auth,"auth.session.create",{session_id:issued.session.id});return finish(jsonRes(request,env,issued,201,{"X-Request-Id":reqId}));}
      if(request.method==="DELETE"&&path==="/v1/auth/session"){const provided=providedKey(request);if(provided.startsWith("aria_sess_"))await kvDelete(env,`session:${await sha256Hex(provided)}`);return finish(jsonRes(request,env,{revoked:true},200,{"X-Request-Id":reqId}));}
      if(path.startsWith("/v1/sync/")){
        const tenantId=tenantIdFrom(request,body,url);
        if(path==="/v1/sync/devices"){
          if(request.method==="POST"){const device={id:safeId(body.device_id),owner:auth.id,tenant_id:tenantId,name:String(body.name||"Device").slice(0,100),platform:body.platform||"",public_key:body.public_key||"",status:"online",last_seen:nowIso(),created_at:nowIso()};await storeJson(env,`sync:device:${auth.id}:${device.id}`,device);return finish(jsonRes(request,env,device,201,{"X-Request-Id":reqId}));}
          if(request.method==="GET")return finish(jsonRes(request,env,{devices:await listRecords(env,auth.master?"sync:device:":`sync:device:${auth.id}:`,auth)},200,{"X-Request-Id":reqId}));
        }
        if(path==="/v1/sync/blobs"){
          if(request.method==="POST"){if(!body.encrypted_blob||!body.nonce&&!body.iv)return errRes(request,env,400,"encrypted_blob aur nonce/iv lazmi hain; server plaintext accept nahi karta","encrypted_blob_required",reqId);const id=safeId(body.id||body.key);const key=`sync:blob:${auth.id}:${tenantId}:${id}`;const existing=await readJson(env,key,null);if(existing&&body.base_version!==undefined&&Number(body.base_version)!==Number(existing.version))return errRes(request,env,409,"Sync conflict: pehle latest version fetch karen","sync_conflict",reqId);const rec={id,owner:auth.id,tenant_id:tenantId,device_id:body.device_id||"",encrypted_blob:String(body.encrypted_blob),nonce:body.nonce||body.iv,algorithm:body.algorithm||"client-side-encrypted",metadata:body.metadata||{},version:Number(existing?.version||0)+1,updated_at:nowIso(),deleted:false};await storeJson(env,key,rec);await storeJson(env,`sync:change:${auth.id}:${Date.now()}-${id}`,{id,owner:auth.id,tenant_id:tenantId,version:rec.version,updated_at:rec.updated_at,type:"upsert"});return finish(jsonRes(request,env,{id,version:rec.version,updated_at:rec.updated_at,server_can_decrypt:false},201,{"X-Request-Id":reqId}));}
          if(request.method==="GET"){const id=url.searchParams.get("id");if(id){const rec=await readJson(env,`sync:blob:${auth.id}:${tenantId}:${safeId(id)}`,null);return rec?finish(jsonRes(request,env,rec,200,{"X-Request-Id":reqId})):errRes(request,env,404,"Blob nahi mili","blob_not_found",reqId);}const blobs=await listRecords(env,`sync:blob:${auth.id}:${tenantId}:`,auth);return finish(jsonRes(request,env,{blobs:blobs.map(({encrypted_blob,...rest})=>({...rest,encrypted_blob_bytes:encrypted_blob?.length||0}))},200,{"X-Request-Id":reqId}));}
          if(request.method==="DELETE"){const id=safeId(body.id||url.searchParams.get("id"));await kvDelete(env,`sync:blob:${auth.id}:${tenantId}:${id}`);await storeJson(env,`sync:change:${auth.id}:${Date.now()}-${id}`,{id,owner:auth.id,tenant_id:tenantId,updated_at:nowIso(),type:"delete"});return finish(jsonRes(request,env,{deleted:true,id},200,{"X-Request-Id":reqId}));}
        }
        if(request.method==="GET"&&path==="/v1/sync/changes"){const since=url.searchParams.get("since")||"";const changes=(await listRecords(env,`sync:change:${auth.id}:`,auth,500)).filter(c=>!since||c.updated_at>since).sort((a,b)=>a.updated_at.localeCompare(b.updated_at));return finish(jsonRes(request,env,{changes,cursor:changes.at(-1)?.updated_at||since},200,{"X-Request-Id":reqId}));}
      }
      if(request.method==="POST"&&path==="/v1/security/prompt-firewall"){return finish(jsonRes(request,env,scanPromptFirewall(body.text||body.input||bodyTextForFirewall(body)),200,{"X-Request-Id":reqId}));}
      if(path==="/v1/security/policy"){if(request.method==="GET")return finish(jsonRes(request,env,await firewallPolicy(env),200,{"X-Request-Id":reqId}));if(request.method==="PUT"||request.method==="POST"){if(!auth.master)return errRes(request,env,403,"Policy sirf admin","admin_required",reqId);const policy={mode:body.mode||"block",block_score:Number(body.block_score||80),paths:Array.isArray(body.paths)?body.paths:(await firewallPolicy(env)).paths,updated_at:nowIso()};await storeJson(env,"security:firewall-policy",policy);await audit(env,auth,"firewall.policy",policy);return finish(jsonRes(request,env,policy,200,{"X-Request-Id":reqId}));}}
      if(path.startsWith("/v1/observability/")){
        if(path.endsWith("/metrics"))return finish(jsonRes(request,env,{version:VERSION,deployment:deploy,metrics:{...OBS.metrics,avg_latency_ms:OBS.metrics.requests?Math.round(OBS.metrics.latency_ms_total/OBS.metrics.requests):0,error_rate:OBS.metrics.requests?OBS.metrics.errors/OBS.metrics.requests:0},usage:USAGE,model_health:Object.fromEntries(MODEL_HEALTH)},200,{"X-Request-Id":reqId}));
        if(path.endsWith("/traces"))return finish(jsonRes(request,env,{traces:OBS.traces.slice(-Number(url.searchParams.get("limit")||100))},200,{"X-Request-Id":reqId}));
        if(path.endsWith("/logs"))return finish(jsonRes(request,env,{logs:OBS.logs.slice(-Number(url.searchParams.get("limit")||100))},200,{"X-Request-Id":reqId}));
        if(path.endsWith("/otel")){const spans=OBS.traces.slice(-100).map(t=>({traceId:t.trace_id,spanId:t.request_id,name:`${t.method} ${t.path}`,kind:2,startTimeUnixNano:String(Date.parse(t.started_at)*1000000),endTimeUnixNano:String(Date.parse(t.ended_at)*1000000),attributes:[{key:"http.status_code",value:{intValue:t.status}},{key:"aria.client",value:{stringValue:t.client}},{key:"aria.model",value:{stringValue:t.model||""}}]}));return finish(jsonRes(request,env,{resourceSpans:[{resource:{attributes:[{key:"service.name",value:{stringValue:"aria-api"}},{key:"service.version",value:{stringValue:VERSION}}]},scopeSpans:[{scope:{name:"aria"},spans}]}]},200,{"X-Request-Id":reqId}));}
      }
      if(request.method==="GET"&&path==="/v1/system/self-test"){const checks={ai_binding:Boolean(env.AI),kv:Boolean(env.ARIA_KV),d1:Boolean(env.DB),vectorize:Boolean(env.VECTORIZE),queue:Boolean(env.JOB_QUEUE),auth_configured:Boolean(env.ARIA_API_KEY||env.CLIENT_KEYS_JSON),sso_configured:Boolean(env.SSO_CLIENT_ID),passkey_configured:Boolean(env.PASSKEY_RP_ID),firewall:await firewallPolicy(env),deployment:deploy,endpoints:ENDPOINTS.length};return finish(jsonRes(request,env,{ok:checks.ai_binding,version:VERSION,checks,note:"Ye static/config self-test hai; asal model/load test deploy ke baad scripts se karen."},200,{"X-Request-Id":reqId}));}
      if(path==="/v1/deployment"){const stored=await readJson(env,"deployment:config",{});if(request.method==="GET")return finish(jsonRes(request,env,{...deploy,...stored,strategy:stored.strategy||"blue-green",rollback_version:stored.rollback_version||null},200,{"X-Request-Id":reqId}));if(request.method==="PUT"||request.method==="POST"){if(!auth.master)return errRes(request,env,403,"Deployment config sirf admin","admin_required",reqId);const cfg={strategy:body.strategy||"blue-green",slot:body.slot||deploy.slot,canary_percent:Math.max(0,Math.min(100,Number(body.canary_percent||0))),rollback_version:body.rollback_version||null,updated_at:nowIso()};await storeJson(env,"deployment:config",cfg);await audit(env,auth,"deployment.config",cfg);return finish(jsonRes(request,env,{...deploy,...cfg},200,{"X-Request-Id":reqId}));}}
      if(path==="/v1/feature-flags"){const tenantId=tenantIdFrom(request,body,url);if(request.method==="GET")return finish(jsonRes(request,env,{tenant_id:tenantId,client_id:auth.id,flags:await resolveFeatureFlags(env,auth,tenantId)},200,{"X-Request-Id":reqId}));if(request.method==="PUT"||request.method==="POST"){if(!auth.master)return errRes(request,env,403,"Feature flags sirf admin","admin_required",reqId);const scope=body.scope||"global";const key=scope==="tenant"?`featureflags:tenant:${safeId(body.tenant_id||tenantId)}`:scope==="client"?`featureflags:client:${safeId(body.client_id||auth.id)}`:"featureflags:global";const current=await readJson(env,key,{});const flags={...current,...(body.flags||{})};await storeJson(env,key,flags);await audit(env,auth,"featureflags.update",{key,flags});return finish(jsonRes(request,env,{scope,flags},200,{"X-Request-Id":reqId}));}}
      if(path.startsWith("/v1/tenants")){
        const parts=path.split("/").filter(Boolean);const tenantId=safeId(parts[2]||body.id||tenantIdFrom(request,body,url));
        if(request.method==="GET"&&!parts[2])return finish(jsonRes(request,env,{tenants:await listRecords(env,"tenant:",null)},200,{"X-Request-Id":reqId}));
        if(request.method==="GET")return finish(jsonRes(request,env,await getTenant(env,tenantId),200,{"X-Request-Id":reqId}));
        if(request.method==="POST"||request.method==="PUT"){if(!auth.master)return errRes(request,env,403,"Tenant sirf admin bana sakta hai","admin_required",reqId);const existing=await getTenant(env,tenantId);const tenant={...existing,id:tenantId,name:String(body.name||existing.name).slice(0,100),plan:body.plan||existing.plan,status:body.status||existing.status,branding:cleanBranding({...existing.branding,...(body.branding||{})}),updated_at:nowIso()};await storeJson(env,`tenant:${tenantId}`,tenant);await audit(env,auth,"tenant.upsert",{id:tenantId});return finish(jsonRes(request,env,tenant,200,{"X-Request-Id":reqId}));}
        if(request.method==="DELETE"){if(!auth.master)return errRes(request,env,403,"Tenant delete sirf admin","admin_required",reqId);await kvDelete(env,`tenant:${tenantId}`);return finish(jsonRes(request,env,{deleted:true,id:tenantId},200,{"X-Request-Id":reqId}));}
      }
      if(path.startsWith("/v1/marketplace/")){
        const defaults=[{id:"capcut-editor",type:"skill",name:"CapCut Editor Skill",version:"1.0.0",price_pkr:0},{id:"youtube-upload",type:"skill",name:"YouTube Upload Skill",version:"1.0.0",price_pkr:0},{id:"laravel-dev",type:"plugin",name:"Laravel Developer Plugin",version:"1.0.0",price_pkr:0},{id:"roman-urdu-support",type:"template",name:"Roman Urdu Support Template",version:"1.0.0",price_pkr:0}];
        if(request.method==="GET"&&path.endsWith("/catalog")){const stored=await listRecords(env,"marketplace:item:",null);return finish(jsonRes(request,env,{items:[...defaults,...stored]},200,{"X-Request-Id":reqId}));}
        if(request.method==="POST"&&path.endsWith("/catalog")){if(!auth.master)return errRes(request,env,403,"Catalog item sirf admin","admin_required",reqId);const item={id:safeId(body.id||body.name),type:body.type||"skill",name:String(body.name||"Item").slice(0,100),version:body.version||"1.0.0",price_pkr:Number(body.price_pkr||0),description:String(body.description||"").slice(0,500),manifest:body.manifest||{},created_at:nowIso()};await storeJson(env,`marketplace:item:${item.id}`,item);return finish(jsonRes(request,env,item,201,{"X-Request-Id":reqId}));}
        if(request.method==="POST"&&path.endsWith("/install")){const itemId=safeId(body.item_id||body.id);const rec={id:crypto.randomUUID(),item_id:itemId,owner:auth.id,tenant_id:tenantIdFrom(request,body,url),status:"installed",installed_at:nowIso()};await storeJson(env,`marketplace:install:${auth.id}:${itemId}`,rec);await audit(env,auth,"marketplace.install",rec);return finish(jsonRes(request,env,rec,201,{"X-Request-Id":reqId}));}
        if(request.method==="GET"&&path.endsWith("/installs"))return finish(jsonRes(request,env,{installs:await listRecords(env,`marketplace:install:${auth.id}:`,auth)},200,{"X-Request-Id":reqId}));
      }
      if(path.startsWith("/v1/compliance/")){
        if(request.method==="GET"&&path.endsWith("/audit-export")){const keys=(await kvList(env,"audit:")).sort().slice(-500);const logs=[];for(const k of keys)logs.push(await readJson(env,k,null));return finish(jsonRes(request,env,{exported_at:nowIso(),logs:logs.filter(Boolean)},200,{"Content-Disposition":"attachment; filename=aria-audit-export.json","X-Request-Id":reqId}));}
        if(path.endsWith("/retention")){if(request.method==="GET")return finish(jsonRes(request,env,await readJson(env,"compliance:retention",{audit_days:90,usage_days:40,memory_days:180,jobs_days:30}),200,{"X-Request-Id":reqId}));if(request.method==="PUT"||request.method==="POST"){if(!auth.master)return errRes(request,env,403,"Retention sirf admin","admin_required",reqId);if(body.cleanup){let deleted=0;for(const prefix of["audit:","usage:","job:"]){for(const k of await kvList(env,prefix)){const r=await readJson(env,k,null);const t=Date.parse(r?.time||r?.created_at||"");if(t&&Date.now()-t>Number(body.days||90)*86400000){await kvDelete(env,k);deleted++;}}}return finish(jsonRes(request,env,{deleted},200,{"X-Request-Id":reqId}));}const policy={audit_days:Number(body.audit_days||90),usage_days:Number(body.usage_days||40),memory_days:Number(body.memory_days||180),jobs_days:Number(body.jobs_days||30),updated_at:nowIso()};await storeJson(env,"compliance:retention",policy);return finish(jsonRes(request,env,policy,200,{"X-Request-Id":reqId}));}}
        if(request.method==="GET"&&path.endsWith("/data-export")){const prefixes=[`memory:${auth.id}:`,`sync:blob:${auth.id}:`,`sync:device:${auth.id}:`,`marketplace:install:${auth.id}:`];const records={};for(const prefix of prefixes)for(const k of await kvList(env,prefix))records[k]=await kvGet(env,k);return finish(jsonRes(request,env,{exported_at:nowIso(),client_id:auth.id,records},200,{"X-Request-Id":reqId}));}
        if(request.method==="POST"&&path.endsWith("/data-delete")){if(body.confirm!=="DELETE_MY_DATA")return errRes(request,env,400,"confirm: DELETE_MY_DATA lazmi hai","confirmation_required",reqId);let deleted=0;for(const prefix of[`memory:${auth.id}:`,`sync:blob:${auth.id}:`,`sync:change:${auth.id}:`,`sync:device:${auth.id}:`,`marketplace:install:${auth.id}:`])for(const k of await kvList(env,prefix)){await kvDelete(env,k);deleted++;}await audit(env,auth,"compliance.data_delete",{deleted});return finish(jsonRes(request,env,{deleted},200,{"X-Request-Id":reqId}));}
      }
      // Admin security
      if(request.method==="GET"&&path==="/v1/admin/audit-log"){const keys=(await kvList(env,"audit:")).sort().slice(-100);const logs=[];for(const k of keys)logs.push(await readJson(env,k,null));return finish(jsonRes(request,env,{logs:logs.filter(Boolean)},200,{"X-Request-Id":reqId}));}
      if(request.method==="GET"&&path==="/v1/admin/backup/export"){const prefixes=BACKUP_PREFIXES;const data={exported_at:new Date().toISOString(),records:{}};for(const prefix of prefixes){for(const k of await kvList(env,prefix))data.records[k]=await kvGet(env,k);}return finish(jsonRes(request,env,data,200,{"X-Request-Id":reqId}));}
      if(request.method==="POST"&&path==="/v1/admin/backup/import"){let count=0;for(const[k,v]of Object.entries(body.records||{})){if(/^(rag:doc:|prompt:|invoice:|device:|feedback:|sync:|tenant:|featureflags:|marketplace:|digital-employee:|iot:|soc:|confidential:|dataset:)/.test(k)){await kvPut(env,k,String(v));count++;}}await audit(env,auth,"backup.import",{count});return finish(jsonRes(request,env,{imported:count},200,{"X-Request-Id":reqId}));}
      return errRes(request,env,404,`Not found: ${request.method} ${path}`,"route_not_found",reqId);
    }catch(e){
      const status=e.status||500;await recordUsage(env,auth,path,"",status,Date.now()-started,budget.units||0);
      return errRes(request,env,status,String(e.message||e),e.code||"server_error",reqId);
    }
  },
  async queue(batch,env){for(const message of batch.messages){const job=await readJson(env,`job:${message.body?.job_id}`,null);if(job&&job.status==="queued")await processJob(env,job);message.ack();}}
};
export{classifyIntent,selectModelCandidates,timingSafeEqual,redactPii,chunkText,cosine,scanPromptFirewall,cleanBranding,classifyActionRisk};
