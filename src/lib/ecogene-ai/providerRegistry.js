import { geminiProvider } from "./providers/gemini.js";
import { groqProvider } from "./providers/groq.js";
import { cloudflareProvider } from "./providers/cloudflare.js";
import { openrouterProvider } from "./providers/openrouter.js";

const providerMap = new Map();

export function registerProvider(provider) {
  if (!provider || !provider.id) {
    throw new Error("Provider registration requires a valid provider.id.");
  }
  providerMap.set(provider.id, provider);
}

// Built-in providers (extensible via registerProvider)
registerProvider(geminiProvider);
registerProvider(groqProvider);
registerProvider(cloudflareProvider);
registerProvider(openrouterProvider);

export function getProvider(providerId) {
  return providerMap.get(providerId) || null;
}

export function getMissingEnvKeys(providerId) {
  const provider = getProvider(providerId);
  if (!provider) return [];
  const keys = Array.isArray(provider.requiredEnvKeys)
    ? provider.requiredEnvKeys
    : provider.envKey
    ? [provider.envKey]
    : [];
  return keys.filter((k) => !(process.env[k] || "").trim());
}

export function getProviderApiKey(providerId) {
  const provider = getProvider(providerId);
  if (!provider || !provider.envKey) return "";
  if (getMissingEnvKeys(providerId).length > 0) return "";
  return (process.env[provider.envKey] || "").trim();
}

export function isProviderConfigured(providerId) {
  return getMissingEnvKeys(providerId).length === 0 && getProviderApiKey(providerId).length > 0;
}

export function listProviders() {
  return Array.from(providerMap.values()).map((provider) => {
    const configured = isProviderConfigured(provider.id);
    const missingEnvKeys = getMissingEnvKeys(provider.id);
    return {
      id: provider.id,
      name: provider.name,
      envKey: provider.envKey,
      missingEnvKeys,
      supportsStreaming: Boolean(provider.supportsStreaming),
      configured,
      status: configured ? "AVAILABLE" : "KEY_MISSING",
    };
  });
}
