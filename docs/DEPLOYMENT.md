# ARIA Blue-Green / Canary Deployment

1. Nayi version pehle staging par deploy karen: `wrangler deploy --env staging`.
2. `/health` aur `/v1/system/self-test` check karen, phir load test chalain.
3. Production mein canary ke liye Cloudflare Worker versions/gradual deployment
   dashboard se percentage set karen. `DEPLOYMENT_SLOT=green` aur
   `CANARY_PERCENT` vars sirf reporting ke liye hain; asal traffic split
   Cloudflare deployment settings se hota hai.
4. Client `X-ARIA-Version-Requested` aur `X-ARIA-Deployment` headers bhej
   sakta hai. `STRICT_VERSION_ROUTING=true` par mismatch 409 dega.
5. Masla ho to Cloudflare dashboard se previous Worker version rollback karen
   aur `/v1/deployment` mein rollback_version record karen.
