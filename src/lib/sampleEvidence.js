// The sampled endpoint projects only measured fields. It cannot attest panel completeness.
export function sampleEvidence(row, lang) {
  const kn = lang === "kn";
  const parameters = row.water_quality_parameters || [];
  const seen = new Map();
  let conflicting = false;
  const concerns = new Set();
  for (const p of parameters) {
    const name = p.parameter_name?.trim();
    if (!name || !p.unit?.trim() || !Number.isFinite(p.measured_value)) continue;
    const key = name.toLowerCase();
    const value = JSON.stringify([p.measured_value, p.unit.trim(), p.result_status]);
    if (seen.has(key) && seen.get(key) !== value) conflicting = true;
    seen.set(key, value);
    if (["exceeds_limit", "within_permissible"].includes(p.result_status)) concerns.add(name);
  }
  const messages = [];
  if (concerns.size) messages.push((kn ? "ಗಮನಿಸಬೇಕಾದ ಅಂಶಗಳು — " : "Concern found — ") + [...concerns].sort().join(", "));
  if (conflicting) messages.push(kn ? "ಅಳತೆಗಳಲ್ಲಿ ವ್ಯತ್ಯಾಸವಿದೆ. ಪ್ರಯೋಗಾಲಯದಲ್ಲಿ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ." :
    "Conflicting readings. Ask a laboratory to confirm them.");
  if (!concerns.size || conflicting) messages.push(kn ? "ನಿಮ್ಮ ಮನೆಯ ನೀರಿನ ಬಗ್ಗೆ ತೀರ್ಮಾನಿಸಲು ಸಾಕಷ್ಟು ಮಾಹಿತಿ ಇಲ್ಲ." :
    "Not enough evidence to assess your household water.");
  return messages.join(" ");
}
