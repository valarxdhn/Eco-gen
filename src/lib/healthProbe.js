// One retry for a transport failure or temporary gateway outage only.
// Both attempts share the route deadline. Never retry writes or an empty response.
export async function probeRead(read, signal) {
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    try {
      const result = await read();
      if (attempt || !result.error || ![0, 502, 503, 504].includes(result.status)) return result;
    } catch (error) {
      if (attempt || !(error instanceof TypeError) || !/fetch failed|network/i.test(error.message)) throw error;
    }
  }
}
