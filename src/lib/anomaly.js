export const PLAUSIBILITY_BOUNDS = {
  turbidity: { min: 0, max: 3000 },
  tds: { min: 0, max: 5000 },
};

export const DEFAULT_THRESHOLDS = {
  turbidity_warning_ntu: 5.0,
  turbidity_critical_ntu: 15.0,
  turbidity_spike_delta_ntu: 4.0,
  tds_warning_ppm: 500.0,
  tds_critical_ppm: 1000.0,
  tds_spike_delta_ppm: 150.0,
  alert_cooldown_sec: 300,
  default_heartbeat_timeout_sec: 300,
};

/**
 * Evaluate a single reading against plausibility bounds, thresholds, and recent history.
 * Separates sensor/hardware faults from water-quality anomalies and never claims
 * confirmed contamination.
 *
 * @param {Object} reading - { device_id, turbidity_ntu, tds_ppm, recorded_at, is_simulated }
 * @param {Object[]} [previousReadings] - Most recent readings first for this device
 * @param {Object} [thresholds]
 * @returns {Array<Object>} candidate alert objects
 */
export function evaluateReadingAnomalies(
  reading,
  previousReadings = [],
  thresholds = DEFAULT_THRESHOLDS
) {
  const cfg = { ...DEFAULT_THRESHOLDS, ...thresholds };
  const candidates = [];
  const turb = Number(reading.turbidity_ntu);
  const tds = Number(reading.tds_ppm);
  const recordedAt = reading.recorded_at || new Date().toISOString();

  // 1. Sensor / Hardware Fault Detection (implausible or disconnected probe values)
  let turbFault = false;
  let tdsFault = false;

  if (
    !Number.isFinite(turb) ||
    turb < PLAUSIBILITY_BOUNDS.turbidity.min ||
    turb > PLAUSIBILITY_BOUNDS.turbidity.max
  ) {
    turbFault = true;
    candidates.push({
      device_id: reading.device_id,
      alert_type: "sensor_fault",
      parameter: "turbidity",
      severity: "critical",
      status: "active",
      explanation: `Implausible turbidity sensor value (${turb} NTU) outside physical bounds [0, ${PLAUSIBILITY_BOUNDS.turbidity.max}] NTU. Flagged as a hardware/sensor fault, not a water anomaly.`,
      reading_value: `${turb} NTU`,
      recorded_at: recordedAt,
    });
  }

  if (
    !Number.isFinite(tds) ||
    tds < PLAUSIBILITY_BOUNDS.tds.min ||
    tds > PLAUSIBILITY_BOUNDS.tds.max ||
    (tds === 0 && turb !== 0)
  ) {
    tdsFault = true;
    candidates.push({
      device_id: reading.device_id,
      alert_type: "sensor_fault",
      parameter: "tds",
      severity: "critical",
      status: "active",
      explanation:
        tds === 0 && turb !== 0
          ? "TDS probe returned 0 ppm while turbidity is non-zero, indicating a likely dry or disconnected TDS probe (sensor fault)."
          : `Implausible TDS sensor value (${tds} ppm) outside physical bounds [0, ${PLAUSIBILITY_BOUNDS.tds.max}] ppm. Flagged as a hardware/sensor fault.`,
      reading_value: `${tds} ppm`,
      recorded_at: recordedAt,
    });
  }

  // 2. Turbidity Thresholds & Sudden Changes (skip if sensor faulted)
  if (!turbFault) {
    if (turb >= cfg.turbidity_critical_ntu) {
      candidates.push({
        device_id: reading.device_id,
        alert_type: "threshold_crossing",
        parameter: "turbidity",
        severity: "critical",
        status: "active",
        explanation: `Turbidity reached ${turb} NTU, exceeding the critical threshold (${cfg.turbidity_critical_ntu} NTU). Indicates elevated suspended solids; requires visual check and lab verification—does not confirm contamination.`,
        reading_value: `${turb} NTU`,
        recorded_at: recordedAt,
      });
    } else if (turb >= cfg.turbidity_warning_ntu) {
      candidates.push({
        device_id: reading.device_id,
        alert_type: "threshold_crossing",
        parameter: "turbidity",
        severity: "warning",
        status: "active",
        explanation: `Turbidity reached ${turb} NTU, exceeding the warning threshold (${cfg.turbidity_warning_ntu} NTU). Monitor trend and check for local runoff.`,
        reading_value: `${turb} NTU`,
        recorded_at: recordedAt,
      });
    }

    const prev = previousReadings[0];
    if (prev && Number.isFinite(Number(prev.turbidity_ntu))) {
      const delta = Math.abs(turb - Number(prev.turbidity_ntu));
      if (delta >= cfg.turbidity_spike_delta_ntu) {
        candidates.push({
          device_id: reading.device_id,
          alert_type: "sudden_spike",
          parameter: "turbidity",
          severity: delta >= cfg.turbidity_spike_delta_ntu * 2 ? "critical" : "warning",
          status: "active",
          explanation: `Sudden turbidity change of ${delta.toFixed(2)} NTU compared to the previous reading (${prev.turbidity_ntu} -> ${turb} NTU).`,
          reading_value: `${turb} NTU`,
          recorded_at: recordedAt,
        });
      }
    }

    if (previousReadings.length >= 2) {
      const r1 = Number(previousReadings[0].turbidity_ntu);
      const r2 = Number(previousReadings[1].turbidity_ntu);
      const step1 = Math.abs(r1 - r2);
      const step2 = Math.abs(turb - r1);
      if (
        step1 >= cfg.turbidity_spike_delta_ntu * 0.5 &&
        step2 >= cfg.turbidity_spike_delta_ntu * 0.5
      ) {
        candidates.push({
          device_id: reading.device_id,
          alert_type: "unusual_variation",
          parameter: "turbidity",
          severity: "warning",
          status: "active",
          explanation: `Consecutive unusual turbidity variation detected across 3 readings (${r2} -> ${r1} -> ${turb} NTU).`,
          reading_value: `${turb} NTU`,
          recorded_at: recordedAt,
        });
      }
    }
  }

  // 3. TDS Thresholds & Sudden Changes (skip if sensor faulted)
  if (!tdsFault) {
    if (tds >= cfg.tds_critical_ppm) {
      candidates.push({
        device_id: reading.device_id,
        alert_type: "threshold_crossing",
        parameter: "tds",
        severity: "critical",
        status: "active",
        explanation: `TDS reached ${tds} ppm, exceeding the critical threshold (${cfg.tds_critical_ppm} ppm). Indicates elevated dissolved ions; requires laboratory testing—does not confirm specific chemical or radiological hazards.`,
        reading_value: `${tds} ppm`,
        recorded_at: recordedAt,
      });
    } else if (tds >= cfg.tds_warning_ppm) {
      candidates.push({
        device_id: reading.device_id,
        alert_type: "threshold_crossing",
        parameter: "tds",
        severity: "warning",
        status: "active",
        explanation: `TDS reached ${tds} ppm, exceeding the warning threshold (${cfg.tds_warning_ppm} ppm).`,
        reading_value: `${tds} ppm`,
        recorded_at: recordedAt,
      });
    }

    const prev = previousReadings[0];
    if (prev && Number.isFinite(Number(prev.tds_ppm))) {
      const delta = Math.abs(tds - Number(prev.tds_ppm));
      if (delta >= cfg.tds_spike_delta_ppm) {
        candidates.push({
          device_id: reading.device_id,
          alert_type: "sudden_spike",
          parameter: "tds",
          severity: delta >= cfg.tds_spike_delta_ppm * 2 ? "critical" : "warning",
          status: "active",
          explanation: `Sudden TDS change of ${delta.toFixed(1)} ppm compared to the previous reading (${prev.tds_ppm} -> ${tds} ppm).`,
          reading_value: `${tds} ppm`,
          recorded_at: recordedAt,
        });
      }
    }
  }

  return candidates;
}

/**
 * Cooldown / debounce filter to prevent alert fatigue.
 * Drops candidate alerts if an alert with the same (device_id, alert_type, parameter)
 * was already recorded within `cooldownSec`.
 *
 * @param {Array<Object>} candidates
 * @param {Array<Object>} recentAlerts
 * @param {number} [cooldownSec]
 * @returns {Array<Object>}
 */
export function applyAlertCooldown(candidates, recentAlerts = [], cooldownSec = 300) {
  if (!Array.isArray(candidates) || candidates.length === 0) return [];
  if (!cooldownSec || cooldownSec <= 0) return candidates;

  const accepted = [];
  for (const cand of candidates) {
    const candTime = Date.parse(cand.recorded_at || "") || Date.now();
    const hasRecentSame = [...recentAlerts, ...accepted].some((existing) => {
      if (
        existing.device_id !== cand.device_id ||
        existing.alert_type !== cand.alert_type ||
        existing.parameter !== cand.parameter
      ) {
        return false;
      }
      const existingTime = Date.parse(existing.recorded_at || "") || 0;
      return Math.abs(candTime - existingTime) < cooldownSec * 1000;
    });

    if (!hasRecentSame) {
      accepted.push(cand);
    }
  }
  return accepted;
}
