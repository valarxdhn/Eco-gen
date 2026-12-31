import "server-only";
import { readFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { listModels } from "./modelRegistry.js";
import { checkAllProvidersHealth } from "./providerHealth.js";

const allowedKeys=["GROQ_API_KEY","GROQ_MODEL"];
let pending;
export async function loadProviderEnvironment() {
  if (
    process.env.NODE_ENV === "development" &&
    process.env.ECOGENE_AI_ENV_FILE
  ) {
    const env = parseEnv(
      await readFile(process.env.ECOGENE_AI_ENV_FILE, "utf8"),
    );
    for (const key of allowedKeys)
      if (!process.env[key] && env[key]) process.env[key] = env[key];
  }
}
async function loadCatalog() {
  await loadProviderEnvironment();
  const health = await checkAllProvidersHealth();
  return listModels({ onlyAvailable: true })
    .filter((m) => health.get(m.providerId)?.modelIds.includes(m.modelId))
    .map(({ id, providerId, modelId, displayName, providerName }) => ({
      id,
      providerId,
      modelId,
      label: providerName + " · " + displayName,
    }));
}
export async function catalog() {
  pending ??= loadCatalog().finally(() => {
    pending = undefined;
  });
  return pending;
}
