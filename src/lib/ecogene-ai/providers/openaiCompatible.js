import { createProviderError } from "../responseHandler.js";

function buildHeaders(apiKey, extraHeaders = {}) {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
    ...extraHeaders,
  };
}

function buildMessages(messages, systemInstruction) {
  return [
    { role: "system", content: systemInstruction },
    ...messages.map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.content,
    })),
  ];
}

async function parseErrorResponse(response, providerName) {
  await response.body?.cancel();
  return createProviderError(providerName + " request failed.", response.status);
}

export async function generateOpenAICompatibleReply({
  baseUrl,
  apiKey,
  providerName,
  modelId,
  messages,
  systemInstruction,
  extraHeaders,
  timeoutMs = 25000, signal,
}) {
  const response = await fetch(baseUrl, {
    method: "POST",
    headers: buildHeaders(apiKey, extraHeaders),
    body: JSON.stringify({
      model: modelId,
      messages: buildMessages(messages, systemInstruction),
      stream: false,
    }),
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]) : AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, providerName);
  }

  const data = await response.json();
  const reply = data?.choices?.[0]?.message?.content;
  if (typeof reply !== "string" || !reply.trim()) {
    throw createProviderError(
      `Received an empty or invalid response from ${providerName}.`,
      502
    );
  }

  return { reply, model: data?.model || modelId };
}

export async function generateOpenAICompatibleStream({
  baseUrl,
  apiKey,
  providerName,
  modelId,
  messages,
  systemInstruction,
  extraHeaders,
  signal,
  timeoutMs = 30000,
}) {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combinedSignal = signal
    ? AbortSignal.any([signal, timeoutSignal])
    : timeoutSignal;

  const response = await fetch(baseUrl, {
    method: "POST",
    headers: buildHeaders(apiKey, extraHeaders),
    body: JSON.stringify({
      model: modelId,
      messages: buildMessages(messages, systemInstruction),
      stream: true,
    }),
    signal: combinedSignal,
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, providerName);
  }

  if (!response.body) {
    throw createProviderError(
      `${providerName} did not return a readable stream.`,
      502
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  return {
    model: modelId,
    async *chunks() {
      let buffer = "";

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line || !line.startsWith("data:")) continue;
            const payload = line.slice(5).trim();
            if (payload === "[DONE]") return;

            let parsed;
            try {
              parsed = JSON.parse(payload);
            } catch {
              continue;
            }

            if (parsed?.error) {
              throw createProviderError(
                parsed.error.message || `${providerName} stream error.`,
                parsed.error.code || 502
              );
            }

            const delta = parsed?.choices?.[0]?.delta?.content;
            if (typeof delta === "string" && delta.length > 0) {
              yield delta;
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
    },
  };
}
