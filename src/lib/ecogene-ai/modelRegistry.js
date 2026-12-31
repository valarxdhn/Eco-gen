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
    if (m.providerId !== "groq") return false;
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
  const envProvider = "groq";
  const envModel = process.env.GROQ_MODEL;

  const available = listModels({ onlyApprovedFree: true, onlyAvailable: true });
  if (available.length === 0) return null;

  const envMatch = available.find(
    (m) => m.providerId === envProvider && m.modelId === envModel
  );
  return envMatch || available[0];
}
