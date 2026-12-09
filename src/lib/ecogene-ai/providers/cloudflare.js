import {
  generateOpenAICompatibleReply,
  generateOpenAICompatibleStream,
} from "./openaiCompatible.js";

function getCloudflareEndpoint() {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  return `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
    accountId
  )}/ai/v1/chat/completions`;
}

export const cloudflareProvider = {
  id: "cloudflare",
  name: "Cloudflare Workers AI",
  envKey: "CLOUDFLARE_API_TOKEN",
  requiredEnvKeys: ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"],
  supportsStreaming: true,

  async generateReply({ apiKey, modelId, messages, systemInstruction }) {
    return generateOpenAICompatibleReply({
      baseUrl: getCloudflareEndpoint(),
      apiKey,
      providerName: "Cloudflare Workers AI",
      modelId,
      messages,
      systemInstruction,
    });
  },

  async generateStream({ apiKey, modelId, messages, systemInstruction, signal }) {
    return generateOpenAICompatibleStream({
      baseUrl: getCloudflareEndpoint(),
      apiKey,
      providerName: "Cloudflare Workers AI",
      modelId,
      messages,
      systemInstruction,
      signal,
    });
  },
};
