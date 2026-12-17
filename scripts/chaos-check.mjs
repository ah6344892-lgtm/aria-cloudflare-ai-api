// Chaos/readiness check — sirf safe GET endpoints, koi destructive action nahi.
const base=(process.env.ARIA_URL||"").replace(/\/$/,""), key=process.env.ARIA_API_KEY||"";
if(!base){console.error("ARIA_URL lazmi hai");process.exit(1);}
for(const path of ["/health","/v1/system/self-test","/v1/observability/metrics"]){
 const r=await fetch(base+path,{headers:key?{Authorization:"Bearer "+key}:{}});
 console.log(path,r.status,await r.text().then(t=>t.slice(0,300)));
}
console.log("Model failure/cooldown asal mein staging par ghalat model env de kar test karen; production par chaos na chalain.");
