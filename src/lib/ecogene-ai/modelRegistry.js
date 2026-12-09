import { getProvider, isProviderConfigured } from "./providerRegistry.js";

export const FREE_CATEGORY = {
  PERMANENT_FREE: "permanent_free",
  LIMITED_FREE_TRIAL: "limited_free_trial",
  CONDITIONAL_FREE: "conditional_free",
  PAID: "paid",
  UNVERIFIED: "unverified",
};

const VERIFIED_DATE = "2026-11-27";

const MODEL_CATALOG = [
  // =========================================================================
  // CATEGORY A: PERMANENT FREE (No credit card, no billing activation)
  // =========================================================================
  {
    id: "gemini-3.5-flash-lite",
    providerId: "gemini",
    providerName: "Google Gemini",
    modelId: "gemini-3.5-flash-lite",
    displayName: "Gemini 3.5 Flash-Lite",
    freeEligibility: FREE_CATEGORY.PERMANENT_FREE,
    freeQuota: "Google AI Studio Free Tier (RPM/TPM/RPD rate-limited)",
    contextWindow: 1048576,
    supportsStreaming: true,
    enabled: true,
    verifiedAt: VERIFIED_DATE,
    pricingDocsUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },
  {
    id: "gemini-3.8-flash",
    providerId: "gemini",
    providerName: "Google Gemini",
    modelId: "gemini-3.8-flash",
    displayName: "Gemini 3.8 Flash",
    freeEligibility: FREE_CATEGORY.PERMANENT_FREE,
    freeQuota: "Google AI Studio Free Tier (RPM/TPM/RPD rate-limited)",
    contextWindow: 1048576,
    supportsStreaming: true,
    enabled: true,
    verifiedAt: VERIFIED_DATE,
    pricingDocsUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },
  {
    id: "gemini-3.5-flash",
    providerId: "gemini",
    providerName: "Google Gemini",
    modelId: "gemini-3.5-flash",
    displayName: "Gemini 3.5 Flash",
    freeEligibility: FREE_CATEGORY.PERMANENT_FREE,
    freeQuota: "Google AI Studio Free Tier (RPM/TPM/RPD rate-limited)",
    contextWindow: 1048576,
    supportsStreaming: true,
    enabled: true,
    verifiedAt: VERIFIED_DATE,
    pricingDocsUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },

  {
    id: "groq-gpt-oss-20b",
    providerId: "groq",
    providerName: "Groq",
    modelId: "openai/gpt-oss-20b",
    displayName: "GPT-OSS 20B",
    freeEligibility: FREE_CATEGORY.PERMANENT_FREE,
    freeQuota: "Groq Free Plan (30 RPM / 1,000 RPD / 8K TPM / 200K TPD)",
    contextWindow: 128000,
    supportsStreaming: true,
    enabled: true,
    verifiedAt: VERIFIED_DATE,
    pricingDocsUrl: "https://console.groq.com/docs/rate-limits",
  },
  {
    id: "groq-gpt-oss-120b",
    providerId: "groq",
    providerName: "Groq",
    modelId: "openai/gpt-oss-120b",
    displayName: "GPT-OSS 120B",
    freeEligibility: FREE_CATEGORY.PERMANENT_FREE,
    freeQuota: "Groq Free Plan (30 RPM / 1,000 RPD / 8K TPM / 200K TPD)",
    contextWindow: 128000,
    supportsStreaming: true,
    enabled: true,
    verifiedAt: VERIFIED_DATE,
    pricingDocsUrl: "https://console.groq.com/docs/rate-limits",
  },
  {
    id: "groq-qwen3.8-27b",
    providerId: "groq",
    providerName: "Groq",
    modelId: "qwen/qwen3.8-27b",
    displayName: "Qwen 3.8 27B",
    freeEligibility: FREE_CATEGORY.PERMANENT_FREE,
    freeQuota: "Groq Free Plan (rate-limited, no card required)",
    contextWindow: 128000,
    supportsStreaming: true,
    enabled: true,
    verifiedAt: VERIFIED_DATE,
    pricingDocsUrl: "https://console.groq.com/docs/rate-limits",
  },

  {
    id: "cloudflare-llama-3.3-70b",
    providerId: "cloudflare",
    providerName: "Cloudflare Workers AI",
    modelId: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
    displayName: "Llama 3.3 70B Instruct",
    freeEligibility: FREE_CATEGORY.PERMANENT_FREE,
    freeQuota: "10,000 free Neurons/day (resets 00:00 UTC)",
    contextWindow: 128000,
    supportsStreaming: true,
    enabled: true,
    verifiedAt: VERIFIED_DATE,
    pricingDocsUrl: "https://developers.cloudflare.com/workers-ai/platform/pricing/",
  },

  {
    id: "openrouter-free",
    providerId: "openrouter",
    providerName: "OpenRouter",
    modelId: "openrouter/free",
    displayName: "OpenRouter Free Router",
    freeEligibility: FREE_CATEGORY.PERMANENT_FREE,
    freeQuota: "$0 Free Models Router (rate-limited)",
    contextWindow: null,
    supportsStreaming: true,
    enabled: true,
    verifiedAt: VERIFIED_DATE,
    pricingDocsUrl: "https://openrouter.ai/docs/guides/routing/routers/free-models-router",
  },

  // =========================================================================
  // CATEGORY B: LIMITED FREE TRIAL (Excluded from default selector)
  // =========================================================================
  {
    id: "nvidia-llama-3.3-70b",
    providerId: "nvidia",
    providerName: "NVIDIA NIM",
    modelId: "meta/llama-3.3-70b-instruct",
    displayName: "Llama 3.3 70B (NIM Trial)",
    freeEligibility: FREE_CATEGORY.LIMITED_FREE_TRIAL,
    freeQuota: "Initial promotional developer credits (e.g., 1,000 credits)",
    contextWindow: 128000,
    supportsStreaming: true,
    enabled: false,
    verifiedAt: VERIFIED_DATE,
    pricingDocsUrl: "https://build.nvidia.com/",
  },
  {
    id: "cohere-command-a",
    providerId: "cohere",
    providerName: "Cohere",
    modelId: "command-a-03-2025",
    displayName: "Command A (Trial)",
    freeEligibility: FREE_CATEGORY.LIMITED_FREE_TRIAL,
    freeQuota: "Trial key: 1,000 calls/month, 20 RPM, non-commercial only",
    contextWindow: 256000,
    supportsStreaming: true,
    enabled: false,
    verifiedAt: VERIFIED_DATE,
    pricingDocsUrl: "https://docs.cohere.com/docs/rate-limits",
  },

  // =========================================================================
  // CATEGORY C & D: CONDITIONAL FREE / PAID (Excluded & server-blocked)
  // =========================================================================
  {
    id: "mistral-medium-latest",
    providerId: "mistral",
    providerName: "Mistral AI",
    modelId: "mistral-medium-latest",
    displayName: "Mistral Medium",
    freeEligibility: FREE_CATEGORY.CONDITIONAL_FREE,
    freeQuota: "Requires Mistral subscription (HTTP 402 observed on live test)",
    contextWindow: 128000,
    supportsStreaming: true,
    enabled: false,
    verifiedAt: VERIFIED_DATE,
    pricingDocsUrl: "https://mistral.ai/pricing",
  },
  {
    id: "sambanova-llama-3.3-70b",
    providerId: "sambanova",
    providerName: "SambaNova Cloud",
    modelId: "Meta-Llama-3.3-70B-Instruct",
    displayName: "Llama 3.3 70B (SambaNova)",
    freeEligibility: FREE_CATEGORY.CONDITIONAL_FREE,
    freeQuota: "Requires payment method / credits",
    contextWindow: 128000,
    supportsStreaming: true,
    enabled: false,
    verifiedAt: VERIFIED_DATE,
    pricingDocsUrl: "https://cloud.sambanova.ai/",
  },
  {
    id: "openai-gpt-5.4",
    providerId: "openai",
    providerName: "OpenAI",
    modelId: "gpt-5.4",
    displayName: "GPT-5.4",
    freeEligibility: FREE_CATEGORY.PAID,
    freeQuota: "Requires prepaid API credits",
    contextWindow: 400000,
    supportsStreaming: true,
    enabled: false,
    verifiedAt: VERIFIED_DATE,
    pricingDocsUrl: "https://platform.openai.com/docs/pricing",
  },
  {
    id: "anthropic-claude-sonnet-5-5",
    providerId: "anthropic",
    providerName: "Anthropic",
    modelId: "claude-sonnet-5-5",
    displayName: "Claude Sonnet 5.5",
    freeEligibility: FREE_CATEGORY.PAID,
    freeQuota: "Requires prepaid API credits",
    contextWindow: 1000000,
    supportsStreaming: true,
    enabled: false,
    verifiedAt: VERIFIED_DATE,
    pricingDocsUrl: "https://docs.anthropic.com/en/docs/about-claude/pricing",
  },
];

const customModels = [];

// Tracks models that hit 402/404/429 during live chat so status updates accurately
const modelRuntimeIssues = new Map();
const ISSUE_TTL_MS = 120000;

export function markModelRuntimeIssue(providerId, modelId, statusCode) {
  if (!providerId || !modelId) return;
  modelRuntimeIssues.set(`${providerId}:${modelId}`, {
    status: statusCode,
    until: Date.now() + ISSUE_TTL_MS,
  });
}

export function getModelRuntimeIssue(providerId, modelId) {
  const key = `${providerId}:${modelId}`;
  const item = modelRuntimeIssues.get(key);
  if (!item) return null;
  if (item.until <= Date.now()) {
    modelRuntimeIssues.delete(key);
    return null;
  }
  return item.status;
}

export function registerModel(entry) {
  if (!entry?.providerId || !entry?.modelId) {
    throw new Error("Model registration requires providerId and modelId.");
  }
  customModels.push(entry);
}

export function isApprovedFreeModel(entry) {
  return Boolean(
    entry &&
      entry.enabled === true &&
      entry.freeEligibility === FREE_CATEGORY.PERMANENT_FREE
  );
}

function enrichModel(entry) {
  const provider = getProvider(entry.providerId);
  const configured = isProviderConfigured(entry.providerId);
  const runtimeIssue = getModelRuntimeIssue(entry.providerId, entry.modelId);
  const approved = isApprovedFreeModel(entry);

  let availabilityStatus = "AVAILABLE";
  if (!approved) {
    availabilityStatus = "BILLING_REQUIRED";
  } else if (!provider || !configured) {
    availabilityStatus = "KEY_MISSING";
  } else if (runtimeIssue) {
    availabilityStatus = runtimeIssue;
  }

  return {
    ...entry,
    providerName: provider?.name || entry.providerName,
    isApprovedFree: approved,
    isAvailable: Boolean(approved && provider && configured && !runtimeIssue),
    availabilityStatus,
  };
}

export function listModels({ onlyApprovedFree = true, onlyAvailable = false } = {}) {
  const all = [...MODEL_CATALOG, ...customModels].map(enrichModel);
  return all.filter((m) => {
    if (onlyApprovedFree && !m.isApprovedFree) return false;
    if (onlyAvailable && !m.isAvailable) return false;
    return true;
  });
}

export function findModel(providerId, modelId) {
  const all = [...MODEL_CATALOG, ...customModels];
  const match = all.find(
    (m) => m.providerId === providerId && m.modelId === modelId
  );
  return match ? enrichModel(match) : null;
}

export function getDefaultAvailableModel() {
  const envProvider = process.env.AI_PROVIDER || "gemini";
  const envGeminiModel = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  const available = listModels({ onlyApprovedFree: true, onlyAvailable: true });
  if (available.length === 0) return null;

  const envMatch = available.find(
    (m) => m.providerId === envProvider && m.modelId === envGeminiModel
  );
  return envMatch || available[0];
}
