import {
  generateOpenAICompatibleReply,
  generateOpenAICompatibleStream,
} from "./openaiCompatible.js";

const OPENROUTER_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

function getOpenRouterHeaders() {
  return {
    "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
    "X-Title": "EcoGene Watch",
  };
}

export const openrouterProvider = {
  id: "openrouter",
  name: "OpenRouter",
  envKey: "OPENROUTER_API_KEY",
  supportsStreaming: true,

  async generateReply({ apiKey, modelId, messages, systemInstruction }) {
    return generateOpenAICompatibleReply({
      baseUrl: OPENROUTER_ENDPOINT,
      apiKey,
      providerName: "OpenRouter",
      modelId,
      messages,
      systemInstruction,
      extraHeaders: getOpenRouterHeaders(),
    });
  },

  async generateStream({ apiKey, modelId, messages, systemInstruction, signal }) {
    return generateOpenAICompatibleStream({
      baseUrl: OPENROUTER_ENDPOINT,
      apiKey,
      providerName: "OpenRouter",
      modelId,
      messages,
      systemInstruction,
      extraHeaders: getOpenRouterHeaders(),
      signal,
    });
  },
};
