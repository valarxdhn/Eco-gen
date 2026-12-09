# Mithya integration audit

The two project directories under `C:/Users/valar/OneDrive/Desktop/projects` are `chatbot` (Mithya, master, f2460cc2f718398ab6e0aba419f906c71dd86ac3) and `ecogene-watch` (separate EcoGene clone, main, bbe7e9fe8bfeee522b48c805553e3e34805504d6). The citizen homepage actually running locally comes from `C:/Users/valar/.codex/worktrees/citizen-experience/Eco-gen`, branch `codex/citizen-experience`, base 639d38d185f26eb92aa3f0bccf4451084f00eea7. Its repository belongs to the Community project checkout. It had ongoing local changes before this integration. Mithya was clean.

Both use npm lockfiles and Next App Router. Mithya uses Next 16.4.6 and React 19.3.0. EcoGene uses Next 16.5.0 and React 19.3.1. Mithya serves models, chat and image routes. Its browser chat manages conversation history and sends bounded context to its router. Its chat supports JSON replies and NDJSON events derived from provider streams. Its personality and image-generation code are specific to Mithya. EcoGene already had a deterministic bilingual guide to selected local report data.

| Source under Mithya lib/ai | Adaptation under EcoGene src/lib/ecogene-ai |
|---|---|
| aiRouter.js, modelRegistry.js, providerRegistry.js | Preserve the model IDs, provider routing, free-model allowlist and cooldown. Inject EcoGene's system instruction. Register only enabled chat providers. |
| providerHealth.js | Retain cached probes. Match exact upstream model IDs. Authenticate OpenRouter's key separately, send Gemini credentials in a header and narrow the Cloudflare catalog search. |
| providers/gemini.js | Keep text chat and streaming via the same Google SDK. Omit image generation. |
| providers/groq.js, openrouter.js, cloudflare.js, openaiCompatible.js | Reuse chat transport, stream parsing, timeout and status handling. Change application attribution. |
| responseHandler.js | Keep the internal error constructor. Return only EcoGene-defined error messages to the browser. |

Mithya also implements adapters for OpenAI, Anthropic, Mistral, Cohere, SambaNova and NVIDIA. Its policy disables their models. Presence of a credential does not make these selectable. No existing shared package or package distribution boundary was found. A focused source copy leaves both repositories independently buildable. No standalone license file was found in Mithya. This provenance records the private source revision and does not grant redistribution rights.

Environment files are project-local. There is no shared parent dotenv configuration. No Mithya source or environment edits were needed. EcoGene uses its own Supabase public projections and website controls.
