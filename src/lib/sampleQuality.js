export function measured(p) {
  return Number.isFinite(p?.measured_value) && Boolean(p.unit?.trim() && p.parameter_name?.trim());
}

export function reversed(row) {
  return Boolean(row.sample_collection_date && row.sample_tested_date &&
    row.sample_collection_date.slice(0,10) > row.sample_tested_date.slice(0,10));
}

// The second projection is only used to account for unavailable fields.
// Never return unqualified numerical values as measurements.
export function samplePanel({panel,water_quality_parameters = [],...row}) {
  const result = {...row,water_quality_parameters:water_quality_parameters.filter(measured)};
  if (Array.isArray(panel)) {
    result.unavailable_parameters = panel.filter(p=>!measured(p)).map(p=>({
      name:p.parameter_name, reason:!Number.isFinite(p.measured_value)?"value":!p.unit?.trim()?"unit":"name"
    }));
  }
  return result;
}
