import {
  getMissingEnvKeys,
  getProviderApiKey,
  listProviders,
} from "./providerRegistry.js";

const HEALTH_CACHE_TTL_MS = 60000;
const healthCache = new Map();

export const HEALTH_STATUS = {
  AVAILABLE: "AVAILABLE",
  KEY_MISSING: "KEY_MISSING",
  AUTHENTICATION_FAILED: "AUTHENTICATION_FAILED",
  MODEL_UNAVAILABLE: "MODEL_UNAVAILABLE",
  FREE_QUOTA_EXHAUSTED: "FREE_QUOTA_EXHAUSTED",
  RATE_LIMITED: "RATE_LIMITED",
  BILLING_REQUIRED: "BILLING_REQUIRED",
  FREE_TIER_UNVERIFIED: "FREE_TIER_UNVERIFIED",
  PROVIDER_ERROR: "PROVIDER_ERROR",
};

function mapHttpStatusToHealth(status, providerName) {
  if (status === 401 || status === 403) {
    return {
      status: HEALTH_STATUS.AUTHENTICATION_FAILED,
      isAvailable: false,
      reason: `${providerName} rejected the configured API key (HTTP ${status}).`,
    };
  }
  if (status === 402) {
    return {
      status: HEALTH_STATUS.BILLING_REQUIRED,
      isAvailable: false,
      reason: `${providerName} requires billing or subscription activation (HTTP 402).`,
    };
  }
  if (status === 404) {
    return {
      status: HEALTH_STATUS.MODEL_UNAVAILABLE,
      isAvailable: false,
      reason: `${providerName} model endpoint was not found (HTTP 404).`,
    };
  }
  if (status === 429) {
    return {
      status: HEALTH_STATUS.RATE_LIMITED,
      isAvailable: false,
      reason: `${providerName} rate limit or free quota exceeded (HTTP 429).`,
    };
  }
  return {
    status: HEALTH_STATUS.PROVIDER_ERROR,
    isAvailable: false,
    reason: `${providerName} returned HTTP ${status}.`,
  };
}

async function probeProviderEndpoint(providerId, apiKey) {
  const timeout = AbortSignal.timeout(6000);

  switch (providerId) {
    case "gemini": {
      const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", {
        headers: {"x-goog-api-key": apiKey}, signal: timeout, cache: "no-store"
      });
      if (!res.ok) return { ok: false, httpStatus: res.status };
      const data = await res.json();
      const ids = Array.isArray(data?.models)
        ? data.models.map((m) => String(m.name || "").replace(/^models\//, ""))
        : [];
      return { ok: true, modelIds: ids, quotaStatus: "unknown" };
    }

    case "groq": {
      const res = await fetch("https://api.groq.com/openai/v1/models", {
        method: "GET",
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: timeout,
      });
      if (!res.ok) return { ok: false, httpStatus: res.status };
      const data = await res.json();
      const ids = Array.isArray(data?.data) ? data.data.map((m) => m.id) : [];
      return { ok: true, modelIds: ids, quotaStatus: "unknown" };
    }

    case "cloudflare": {
      const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
      const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
        accountId
      )}/ai/models/search?search=llama-3.3-70b-instruct-fp8-fast`;
      const res = await fetch(url, {
        method: "GET",
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: timeout,
      });
      if (!res.ok) return { ok: false, httpStatus: res.status };
      const data = await res.json();
      const ids = Array.isArray(data?.result) ? data.result.map((m) => m.name) : [];
      return {
        ok: true,
        modelIds: ids,
        quotaStatus: "10,000 Neurons/day (resets 00:00 UTC)",
      };
    }

    case "openrouter": {
      const auth = await fetch("https://openrouter.ai/api/v1/key", {headers: {Authorization: "Bearer " + apiKey}, signal: timeout});
      if (!auth.ok) return {ok: false, httpStatus: auth.status};
      const res = await fetch("https://openrouter.ai/api/v1/models", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "HTTP-Referer":
            process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
          "X-Title": "EcoGene Watch",
        },
        signal: timeout,
      });
      if (!res.ok) return { ok: false, httpStatus: res.status };
      const data = await res.json();
      const ids = Array.isArray(data?.data) ? data.data.map((m) => m.id) : [];
      return { ok: true, modelIds: ids, quotaStatus: "unknown" };
    }

    default:
      return { ok: true, modelIds: [], quotaStatus: "unknown" };
  }
}

export async function checkProviderHealth(provider, { forceRefresh = false } = {}) {
  const missingKeys = getMissingEnvKeys(provider.id);
  const apiKey = getProviderApiKey(provider.id);

  if (missingKeys.length > 0 || !apiKey) {
    return {
      providerId: provider.id,
      status: HEALTH_STATUS.KEY_MISSING,
      isAvailable: false,
      quotaStatus: "unknown",
      reason: `Missing ${missingKeys.join(", ") || provider.envKey} in .env.local.`,
      modelIds: [],
      checkedAt: Date.now(),
    };
  }

  const cached = healthCache.get(provider.id);
  if (
    !forceRefresh &&
    cached &&
    Date.now() - cached.checkedAt < HEALTH_CACHE_TTL_MS
  ) {
    return cached;
  }

  let result;
  try {
    const probe = await probeProviderEndpoint(provider.id, apiKey);
    if (!probe.ok) {
      const mapped = mapHttpStatusToHealth(probe.httpStatus, provider.name);
      result = {
        providerId: provider.id,
        ...mapped,
        quotaStatus: "unknown",
        modelIds: [],
        checkedAt: Date.now(),
      };
    } else {
      result = {
        providerId: provider.id,
        status: HEALTH_STATUS.AVAILABLE,
        isAvailable: true,
        quotaStatus: probe.quotaStatus || "unknown",
        reason: "Connected",
        modelIds: probe.modelIds || [],
        checkedAt: Date.now(),
      };
    }
  } catch (err) {
    result = {
      providerId: provider.id,
      status: HEALTH_STATUS.PROVIDER_ERROR,
      isAvailable: false,
      quotaStatus: "unknown",
      reason:
        err?.name === "TimeoutError"
          ? `${provider.name} health check timed out.`
          : `Unable to reach ${provider.name}.`,
      modelIds: [],
      checkedAt: Date.now(),
    };
  }

  healthCache.set(provider.id, result);
  return result;
}

export async function checkAllProvidersHealth({
  providerIds = null,
  forceRefresh = false,
} = {}) {
  const all = listProviders();
  const targets = providerIds
    ? all.filter((p) => providerIds.has(p.id))
    : all;

  const checks = await Promise.all(
    targets.map((p) => checkProviderHealth(p, { forceRefresh }))
  );

  const map = new Map();
  for (const check of checks) {
    map.set(check.providerId, check);
  }
  return map;
}
