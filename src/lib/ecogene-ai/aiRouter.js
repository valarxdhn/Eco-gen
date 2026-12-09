import {
  findModel,
  getDefaultAvailableModel,
  isApprovedFreeModel,
  markModelRuntimeIssue,
} from "./modelRegistry.js";
import { HEALTH_STATUS } from "./providerHealth.js";
import { getMissingEnvKeys, getProvider, getProviderApiKey } from "./providerRegistry.js";
import { createProviderError } from "./responseHandler.js";

function resolveTargetModel(requestedProviderId, requestedModelId) {
  if (requestedProviderId && requestedModelId) {
    const modelEntry = findModel(requestedProviderId, requestedModelId);
    if (!modelEntry) {
      throw createProviderError(
        `Model "${requestedModelId}" on provider "${requestedProviderId}" is not in Mithya's approved free model registry.`,
        403,
        "FREE_ONLY_BLOCKED"
      );
    }

    // Strict server-side free-only allowlist check (fail closed)
    if (!isApprovedFreeModel(modelEntry)) {
      throw createProviderError(
        `"${modelEntry.displayName}" is not approved for Free-Only mode (requires billing, payment details, or trial verification). Please select an approved free model.`,
        403,
        "FREE_ONLY_BLOCKED"
      );
    }

    const provider = getProvider(modelEntry.providerId);
    const missingKeys = getMissingEnvKeys(modelEntry.providerId);
    const apiKey = getProviderApiKey(modelEntry.providerId);

    if (!provider || missingKeys.length > 0 || !apiKey) {
      throw createProviderError(
        `${modelEntry.providerName} is missing required server credentials (${missingKeys.join(", ") || provider?.envKey || "API key"}). Please select another free model.`,
        401
      );
    }
    return { modelEntry, provider, apiKey };
  }

  const fallback = getDefaultAvailableModel();
  if (!fallback) {
    throw createProviderError(
      "No approved free AI providers are configured. Add a free-tier key (GEMINI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY, or CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID) to .env.local.",
      401
    );
  }
  const provider = getProvider(fallback.providerId);
  const apiKey = getProviderApiKey(fallback.providerId);
  return { modelEntry: fallback, provider, apiKey };
}

export async function routeChatRequest({
  messages,
  systemInstruction,
  stream = true,
  providerId,
  modelId,
  signal,
}) {
  const { modelEntry, provider, apiKey } = resolveTargetModel(
    providerId,
    modelId
  );


  const shouldStream =
    Boolean(stream) &&
    Boolean(provider.supportsStreaming) &&
    Boolean(modelEntry.supportsStreaming) &&
    typeof provider.generateStream === "function";

  try {
    if (!shouldStream) {
      const result = await provider.generateReply({
        apiKey,
        modelId: modelEntry.modelId,
        messages,
        systemInstruction,
        signal,
      });
      return {
        streaming: false,
        providerId: modelEntry.providerId,
        providerName: modelEntry.providerName,
        model: result.model || modelEntry.modelId,
        reply: result.reply,
      };
    }

    const streamResult = await provider.generateStream({
      apiKey,
      modelId: modelEntry.modelId,
      messages,
      systemInstruction,
      signal,
    });

    return {
      streaming: true,
      providerId: modelEntry.providerId,
      providerName: modelEntry.providerName,
      model: streamResult.model || modelEntry.modelId,
      chunks: streamResult.chunks,
    };
  } catch (err) {
    if (err?.status === 429) {
      markModelRuntimeIssue(
        modelEntry.providerId,
        modelEntry.modelId,
        HEALTH_STATUS.FREE_QUOTA_EXHAUSTED
      );
    } else if (err?.status === 402) {
      markModelRuntimeIssue(
        modelEntry.providerId,
        modelEntry.modelId,
        HEALTH_STATUS.BILLING_REQUIRED
      );
    } else if (err?.status === 404) {
      markModelRuntimeIssue(
        modelEntry.providerId,
        modelEntry.modelId,
        HEALTH_STATUS.MODEL_UNAVAILABLE
      );
    }
    throw err;
  }
}
