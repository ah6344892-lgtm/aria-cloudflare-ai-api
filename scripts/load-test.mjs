// ARIA load test — deploy ke baad boss khud chalaye.
// Usage: ARIA_URL=https://... ARIA_API_KEY=... node scripts/load-test.mjs 50 5
const base=(process.env.ARIA_URL||"").replace(/\/$/,""), key=process.env.ARIA_API_KEY||"";
const total=Number(process.argv[2]||50), concurrency=Number(process.argv[3]||5);
if(!base||!key){console.error("ARIA_URL aur ARIA_API_KEY env lazmi hain");process.exit(1);}
let done=0,errors=0;const lat=[];
async function worker(){while(done<total){done++;const t=Date.now();try{const r=await fetch(base+"/v1/models",{headers:{Authorization:"Bearer "+key}});lat.push(Date.now()-t);if(!r.ok)errors++;}catch{errors++;}}}
await Promise.all(Array.from({length:concurrency},worker));
lat.sort((a,b)=>a-b);console.log({total,errors,p50_ms:lat[Math.floor(lat.length*.5)],p95_ms:lat[Math.floor(lat.length*.95)]});
