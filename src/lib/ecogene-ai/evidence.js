import { laboratoryDirectory, laboratoryCapture } from "../wqmisPublished.js";
import {
  canonicalDistrict,
  scopeKarnatakaQuery,
  inKarnataka,
} from "../karnatakaScope.js";
import { reservoirSites } from "../../data/reservoirSites.js";

export function districtIn(question) {
  const words = question.split(/[^a-z]+/i).filter(Boolean);
  const found = new Set();
  words.forEach((word, i) => {
    const district =
      canonicalDistrict(word + " " + (words[i + 1] || "")) ||
      canonicalDistrict(word);
    if (district) found.add(district);
  });
  return [...found];
}

const datasets = {
  groundwater: {
    view: "published_groundwater_stations",
    columns: "state,district,village,observed_at,measured_value,unit,agency",
    date: "observed_at",
    filter: ["agency", "CGWB"],
  },
  samples: {
    view: "published_wqmis_normalized_records",
    columns:
      "state,district,village,testing_date,source,report_type,ph,tds,turbidity,fluoride,nitrate,iron,chloride,laboratory_name",
    date: "testing_date",
    filter: ["source", "JJM_WQMIS"],
  },
};
const sampleUnits = {
  ph: "pH",
  tds: "mg/L",
  turbidity: "NTU",
  fluoride: "mg/L",
  nitrate: "mg/L",
  iron: "mg/L",
  chloride: "mg/L",
};
export async function evidence(question, district, getClient, signal) {
  const records = [],
    notes = [];
  const labQuestion = /\blab(?:s|orator(?:y|ies))?\b|ಪ್ರಯೋಗಾಲಯ/i.test(question);
  const directoryIntent = /near|where|find|directory|list|address|contact|facility|facilities|which|how many|ಹತ್ತಿರ|ಎಲ್ಲಿ/i.test(question) ||
    (labQuestion && district && !/results?|readings?|samples?|measured|measurement/i.test(question));
  const testingService = /where.{0,70}(?:test.{0,25}water|water.{0,25}test)|where.{0,50}(?:submit|send).{0,30}sample/i.test(question);
  if (((labQuestion && directoryIntent) || testingService) && !/lab(?:oratory)? (?:results?|readings?)|sample measurements/i.test(question)) {
    if (!district) return { records, notes: ["Ask which Karnataka district the user wants to search."] };
    const entry = laboratoryDirectory?.records.find(row => canonicalDistrict(row.district) === district);
    if (entry) records.push({ district, value: entry.metrics.laboratories, unit: "listed laboratories",
      date: laboratoryCapture, source: "WQMIS WQ3 laboratory directory", reference: laboratoryDirectory.source_url });
    if (district === "Dakshina Kannada") {
      for (const [location, address] of [
        ["RDW&SD district water testing laboratory, Mangaluru", "Zilla Panchayat building, Kottara, Mangaluru 575006"],
        ["RDW&SD sub-divisional water testing laboratory, Puttur", "Assistant Executive Engineer’s office, Darbe, Puttur 574202"],
        ["RDW&SD water testing laboratory, Belthangady", "Near the MLA office, Belthangady 574214"],
      ]) records.push({ district, location, address, source: "JJM WQMIS facility directory",
        reference: "https://ejalshakti.gov.in/WQMIS/Main/lab_parameterlist?st_id=15" });
    }
    notes.push("District directory coverage. Distance, opening hours and public sample acceptance are unverified.");
    return { records, notes };
  }
  const groundwater =
    /groundwater|ground water|water table|well depth|ಅಂತರ್ಜಲ/i.test(question);
  const rainfall = /rain|ಮಳೆ/i.test(question);
  const reservoirs = /reservoir|\bdam\b|ಜಲಾಶಯ/i.test(question);
  const general =
    /^(what (does|is|are)|explain|define|meaning of)\b/i.test(question) &&
    !/latest|recent|reading|station|near|sample|district|report|my |level in/i.test(
      question,
    );
  if (general && !districtIn(question).length && !/\b(?:near|in|at)\s+(?!water\b|drinking water\b|groundwater\b)/i.test(question))
    return { records, notes: ["General explanation only."] };
  if (rainfall)
    notes.push("No verified rainfall observation feed is connected.");
  if (reservoirs) {
    notes.push(
      "The reservoir directory gives locations only. Storage and release measurements are unavailable.",
    );
    for (const site of reservoirSites.filter(
      (s) => !district || s.district === district,
    ))
      records.push({
        district: site.district,
        location: site.title,
        source: site.source,
        reference: site.link,
      });
  }
  const samples =
    /quality|laboratory|sample|fluoride|nitrate|tds|turbidity|chloride|\bph\b|iron|ಗುಣಮಟ್ಟ/i.test(
      question,
    );
  const topics = [
    ...(groundwater ? ["groundwater"] : []),
    ...(samples || (!rainfall && !reservoirs && !groundwater)
      ? ["samples"]
      : []),
  ];
  if (!district && topics.length)
    return {
      records,
      notes: [...notes, "Select a Karnataka district for local observations."],
    };
  for (const topic of topics) {
    const spec = datasets[topic];
    try {
      let query = getClient()
        .from(spec.view)
        .select(spec.columns)
        .eq(...spec.filter);
      if (topic === "samples") {
        query = query.in(
          "report_type",
          /laboratory|lab test/i.test(question)
            ? ["WQ2", "WQ4"]
            : ["WQ2", "WQ4", "WQ5"],
        );
        const parameter = Object.keys(sampleUnits).find((p) =>
          new RegExp("\\b" + p + "\\b", "i").test(question),
        );
        if (parameter) query = query.not(parameter, "is", null);
      }
      const { data, error } = await scopeKarnatakaQuery(query, { district })
        .not(spec.date, "is", null)
        .order(spec.date, { ascending: false })
        .limit(3)
        .abortSignal(signal);
      if (error) throw Error();
      let count = 0;
      for (const row of data.filter((r) => inKarnataka(r, district))) {
        const location = row.village || row.district;
        const common = {
          district: row.district,
          location,
          date: row[spec.date],
        };
        if (topic === "groundwater" && row.measured_value != null) {
          records.push({
            ...common,
            source: "CGWB / NWDP",
            parameter: "Groundwater level",
            value: row.measured_value,
            unit: row.unit,
          });
          count++;
        } else if (topic === "samples")
          for (const [parameter, unit] of Object.entries(sampleUnits)) {
            if (row[parameter] != null) {
              records.push({
                ...common,
                source: "JJM WQMIS " + row.report_type,
                parameter,
                value: row[parameter],
                unit,
              });
              count++;
            }
          }
      }
      notes.push(
        count
          ? "Up to three latest available " +
              topic +
              " records. These do not establish household water safety or a historical trend."
          : "No matching published " + topic + " measurements returned.",
      );
    } catch {
      notes.push(
        "The " +
          topic +
          " data service could not be read. Coverage is unknown.",
      );
    }
  }
  return { records, notes };
}
