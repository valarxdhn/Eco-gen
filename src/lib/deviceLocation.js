import { distanceKm } from "./citizenWater.js";

// A single user-initiated search. No persistence or background tracking.
export function requestDeviceLocation(geo, success, failure, signal) {
  if (signal.aborted) return;
  const started = Date.now();
  let watch, settle, best, conflict = false, stopped = false;
  const deadline = setTimeout(() => finish("timeout"), 25000);

  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(deadline);
    clearTimeout(settle);
    signal.removeEventListener("abort", stop);
    if (watch !== undefined) geo.clearWatch(watch);
  }

  function finish(reason) {
    if (stopped) return;
    stop();
    if (reason === "denied") return failure(reason);
    if (!best) return failure(reason || "unavailable");
    // The smallest nearby search radius is 5 km.
    if (conflict || best.coords.accuracy >= 5000) return failure("uncertain");
    success(best);
  }

  function receive(position) {
    if (stopped || position.timestamp < started - 1000) return;
    const { latitude, longitude, accuracy } = position.coords;
    if (![latitude, longitude, accuracy].every(Number.isFinite) ||
        Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || accuracy <= 0) return;
    if (!best) {
      best = position;
      settle = setTimeout(() => finish(), accuracy <= 100 ? 2500 : 8000);
      return;
    }
    const previous = best.coords;
    const km = distanceKm([latitude, longitude], [previous.latitude, previous.longitude]);
    // Avoid choosing between distant, similarly precise fixes. A much
    // sharper reading can supersede an earlier network estimate.
    if (accuracy * 3 <= previous.accuracy) conflict = false;
    else if (km > 25 && accuracy < previous.accuracy * 3) conflict = true;
    if (accuracy <= previous.accuracy) best = position;
    if (!conflict && best.coords.accuracy <= 100) finish();
  }

  function error({code}) {
    if (code === 1) finish("denied");
    else if (code === 3 || watch === undefined) finish(code === 3 ? "timeout" : "unavailable");
  }

  signal.addEventListener("abort", stop, {once:true});
  const options = {enableHighAccuracy:true, maximumAge:0, timeout:18000};
  try {
    if (typeof geo.watchPosition === "function" && typeof geo.clearWatch === "function") {
      watch = geo.watchPosition(receive, error, options);
      if (stopped) geo.clearWatch(watch);
    } else {
      geo.getCurrentPosition(position => { receive(position); finish(); }, error, options);
    }
  } catch {
    finish("unavailable");
  }
}
