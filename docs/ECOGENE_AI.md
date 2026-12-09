# EcoGene AI

Open the citizen homepage at [Ask EcoGene AI](http://127.0.0.1:3001/#ecogene-ai). Select a district on the homepage or name it in your question. Ask in English or Kannada, then expand **View source records** to inspect the underlying observations. The local report guide remains available without a provider. The chat keeps up to ten turns in page memory. Clear, reload or change the selected district to end that conversation.

## Local setup

Both apps use their own npm lockfile. Run `npm ci` in each directory on a fresh installation. These PowerShell commands use the existing checkouts and independent ports.

**Mithya**

```powershell
Set-Location "C:/Users/valar/OneDrive/Desktop/projects/chatbot"
npm run dev -- --hostname 127.0.0.1 --port 3012
```

**EcoGene**

```powershell
Set-Location "C:/Users/valar/.codex/worktrees/citizen-experience/Eco-gen"
node --env-file="C:/Users/valar/OneDrive/Documents/ChatGPT/Community project/.env.local" ./node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3001
```

The EcoGene command loads the existing EcoGene workspace configuration for its other routes. If the preview is already running, open it directly. For a standalone checkout, configure EcoGene's own environment from `.env.example` and run `npm run dev`. The assistant's database reader needs `NEXT_PUBLIC_SUPABASE_URL` and either `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` or `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

| Provider | Private server variables | Allowed model IDs |
|---|---|---|
| Gemini | GEMINI_API_KEY | gemini-3.5-flash-lite, gemini-3.8-flash, gemini-3.5-flash |
| Groq | GROQ_API_KEY | openai/gpt-oss-20b, openai/gpt-oss-120b, qwen/qwen3.8-27b |
| Workers AI | CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID | @cf/meta/llama-3.3-70b-instruct-fp8-fast |
| OpenRouter | OPENROUTER_API_KEY | openrouter/free |

Use server secrets assigned to EcoGene, or set `ECOGENE_AI_ENV_FILE` to an authorized dotenv file in local development. This checkout has an ignored development-only file containing the path to Mithya's existing configuration. The loader imports only the five named settings above. Existing server values take priority. The optional file is ignored by production. The repositories do not share an environment by default. Billing and quota entitlements belong to each upstream account.

## Request flow

1. For API clients, `GET /api/ecogene-ai` returns public model labels and IDs. The citizen interface lets the server select the default. Mithya's model allowlist is intersected with configured credentials, cached upstream model catalogs and recent failures. The default is the first available registry entry. Refresh updates the options subject to the one-minute health cache.
2. `POST /api/ecogene-ai` validates the selected model, conversation roles, request size, district and message lengths. The intended audience is anonymous citizens. Only the anonymous public database reader is used. Site middleware checks browser request origins.
3. General definitions can be answered without a database lookup. Local questions use a controlled reader under `src/lib/ecogene-ai/evidence.js`. The model cannot select tables, issue SQL or invoke tools. Up to three source rows per dataset are sorted by observation date. Returned rows are checked again against the Karnataka district list. General and follow-up intent matching uses simple language rules. More complex requests can require an explicit district and parameter.
4. The server sends the question, up to six recent messages and the public evidence packet to the selected provider. EcoGene's own instruction distinguishes observations, interpretation and missing information. A reservoir directory entry is evidence of a location only. The provider receives no database credentials, user profiles or private reports.
5. The upstream stream is assembled into a complete answer with separate server-generated evidence. The browser renders Markdown with embedded HTML, images and model-supplied hyperlinks disabled. Failed requests preserve the draft and previous turns. There is no cross-provider fallback or automatic generation retry.

## Source coverage

| Subject | Source and limits |
|---|---|
| Water samples | Anonymous projection `published_wqmis_normalized_records`, source JJM_WQMIS, sample reports WQ2/WQ4 and field tests WQ5. Includes available normalized pH, TDS, turbidity, fluoride, nitrate, iron and chloride. Lab-specific requests select WQ2/WQ4. |
| Groundwater | Anonymous projection `published_groundwater_stations`, agency CGWB. Includes the latest published observation per station, district, locality, date, level and unit. This view cannot establish a historical trend. |
| Geography | The shared Karnataka scope module validates recognized state and district aliases at query time and after retrieval. A district query may include multiple villages. |
| Reservoirs | Existing five-site KSDMA/CWC directory in EcoGene. No verified storage or release series is connected. |
| Rainfall | No verified rainfall feed is connected to chat. Retrieval distinguishes an unavailable feed, a failed read and a successful empty result. |

## Operational limits and troubleshooting

The request body limit is 24,000 bytes. Up to seven alternating messages of up to 2,000 characters each are accepted. Providers have request timeouts and a 14,000-character response cap. The process-wide chat budget is 20 POSTs per minute and applies to anonymous tools and browsers. A public deployment across multiple instances would need a shared quota control. The browser retains chat only in memory. An external provider receives the submitted content under its own retention policy.

If chat is unavailable, check server configuration and upstream access, then retry after the cooldown. Transient failures leave the conversation available for retry. For missing local data, check the district and the dated source rows before interpreting the answer. A model can still misinterpret evidence. Use source records for verification.

## Local verification

Both projects passed lint and production builds. EcoGene passed 73 automated tests including four assistant regression checks. Mithya has no test script. Both applications generated live responses using Gemini Flash-Lite, Groq GPT-OSS 20B, Workers AI Llama and OpenRouter Free Router. Eight models passed discovery. The additional four individual models were not generation-tested. Mithya's image endpoint rejected an empty request; image generation was outside this chat integration.

EcoGene returned a dated WQ2 pH record from Parathanahalli, Belagavi. A 390-pixel browser test switched to Groq, retrieved the CGWB/NWDP record at Abhyath Mangale, Kodagu (2.06 m on 30 November 2020), opened the chat on the citizen page and cleared both messages. The page fit the viewport. Udupi's empty groundwater selection produced a missing-data answer. Invalid district, role, origin, model and oversize requests were rejected. Research, analytics, groundwater, water quality, reports and map pages returned HTTP 200. This route smoke check does not validate every map control, report submission or staff workflow.

## Report photograph checks

The report form previews the selected photo and requests advisory visual relevance from the server. The photo endpoint uses only Gemini 3.5 Flash-Lite. It validates JPEG, PNG or WebP input, strips metadata and downsizes a separate copy before analysis. The API returns a status, a reason and visible observations. The original report submission, tracking and moderation are independent of the result. The check does not write to storage or the database.
