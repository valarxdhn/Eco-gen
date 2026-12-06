/**
 * Derive effective device connectivity status from its stored status,
 * last_seen_at timestamp, and configured heartbeat timeout.
 *
 * @param {Object} device
 * @param {number} [nowMs]
 * @returns {"online" | "offline" | "inactive"}
 */
export function computeEffectiveDeviceStatus(device, nowMs = Date.now()) {
  if (!device) return "offline";
  if (device.status === "inactive") return "inactive";
  if (!device.last_seen_at) return "offline";

  const lastSeenMs = Date.parse(device.last_seen_at);
  if (!Number.isFinite(lastSeenMs)) return "offline";

  const timeoutSec = Number(device.heartbeat_timeout_sec) > 0
    ? Number(device.heartbeat_timeout_sec)
    : 300;

  return nowMs - lastSeenMs <= timeoutSec * 1000 ? "online" : "offline";
}
