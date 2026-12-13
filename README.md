# ARIA 6.0 Pro — Cloudflare Workers AI API

Cloudflare ke GPUs par apni **OpenAI-compatible AI API** chalayein (0% load on your local laptop).

## 1. GitHub se Cloudflare par Deploy karne ka Tarika
1. Is folder ko ek naye **GitHub repository** mein push karein:
   ```bash
   git init
   git add .
   git commit -m "Initial ARIA Cloudflare AI API"
   git branch -M main
   git remote add origin https://github.com/<YOUR_USER>/aria-cloudflare-ai-api.git
   git push -u origin main
   ```
2. **Cloudflare Dashboard** kholein -> **Workers & Pages** -> **Create** -> **Import a repository**.
3. Apna GitHub repo select karein (`wrangler.toml` khud detect ho jayega) aur **Deploy** par click karein.
4. Deploy hone ke baad Worker ki **Settings -> Variables and Secrets** mein ja kar ek Secret add karein:
   * **Name:** `ARIA_API_KEY`
   * **Value:** Koi bhi apna strong password/token (e.g. `aria_sk_mysecret_123`)
5. Aapka live API URL mil jayega, jaise:
   `https://aria-ai-api.<your-subdomain>.workers.dev/v1`

## 2. Available Big Models
- `llama-3.3-70b` -> `@cf/meta/llama-3.3-70b-instruct-fp8-fast` (Default, 70B fast)
- `qwen-2.5-72b` -> `@cf/qwen/qwen2.5-72b-instruct` (72B Multilingual)
- `deepseek-r1-32b` -> `@cf/deepseek-ai/deepseek-r1-distill-qwen-32b` (Reasoning)
- `qwen-2.5-coder-32b` -> `@cf/qwen/qwen2.5-coder-32b-instruct` (Pro Coding)
- `llama-3.1-8b` -> `@cf/meta/llama-3.1-8b-instruct-fast` (Ultra Fast)

## 3. Laptop / ARIA 6.0 mein kaise use karein
ARIA 6.0 `config/api_keys.json` ya settings mein:
- `secondary_llm_url`: `https://aria-ai-api.<your-subdomain>.workers.dev/v1`
- `secondary_llm_model`: `auto` (Roman Urdu -> Qwen2.5-72B, Coding -> Qwen2.5-Coder-32B)
- `secondary_llm_key`: `<Aapka ARIA_API_KEY>`
