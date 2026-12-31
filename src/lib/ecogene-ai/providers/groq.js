import {
  generateOpenAICompatibleReply,
  generateOpenAICompatibleStream,
} from "./openaiCompatible.js";

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

export const groqProvider = {
  id: "groq",
  name: "Groq",
  envKey: "GROQ_API_KEY",
  supportsStreaming: true,

  async generateReply({ apiKey, modelId, messages, systemInstruction, timeoutMs = 2500, signal }) {
    return generateOpenAICompatibleReply({
      baseUrl: GROQ_ENDPOINT, timeoutMs, signal,
      apiKey,
      providerName: "Groq",
      modelId,
      messages,
      systemInstruction,
    });
  },

  async generateStream({ apiKey, modelId, messages, systemInstruction, signal }) {
    return generateOpenAICompatibleStream({
      baseUrl: GROQ_ENDPOINT,
      apiKey,
      providerName: "Groq",
      modelId,
      messages,
      systemInstruction,
      signal,
    });
  },
};
