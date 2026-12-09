import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rename, rm, rmdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { parseArgs, promisify } from "node:util";
import { enCriptedAES, WQMIS_BASE_URL } from "../src/lib/wqmisCollector.js";
import { archiveWqmisRows } from "./wqmis-archive.mjs";

const run = promisify(execFile);
const reports = `${WQMIS_BASE_URL}/Report`;
const parameters = [
  [10, "Chloride"], [3, "Colour"], [34, "E. coli"], [11, "Fluoride"], [60, "Free residual Chlorine"],
  [19, "Iron"], [13, "Nitrate"], [4, "Odour"], [7, "pH"], [14, "Sulphate"], [8, "TDS"],
  [9, "Total Alkalinity"], [26, "Total Arsenic"], [35, "Total coliform"], [18, "Total Hardness"], [6, "Turbidity"],
];
const metrics = {
  Noofsources: "sources",
  No_of_WTP: "water_treatment_plants",
  No_of_Storage_structure: "storage_structures",
  No_of_Villages: "villages",
  No_of_Schools: "schools",
  No_of_Anganwadi_centres: "anganwadi_centres",
};
const endpoint = `${reports}/get_Report_Parameter_wise`;
const { values } = parseArgs({ options: {
  snapshot: { type: "string" }, output: { type: "string" }, import: { type: "boolean" },
} });
if (!values.snapshot || !values.output) {
  throw Error("Supply --snapshot with a verified district bundle and --output with a checkpoint directory");
}
const snapshot = JSON.parse(await readFile(values.snapshot, "utf8"));
const districts = snapshot.reports?.WQ1?.records;
if (snapshot.state !== "Karnataka" || !/^\d{4}-\d{4}$/.test(snapshot.financial_year) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(snapshot.captured_on) ||
    districts?.length !== 31 || new Set(districts.map(row => row.district_id)).size !== 31) {
  throw Error("Expected a complete Karnataka WQ1 district snapshot");
}
const year = snapshot.financial_year;
const capturedOn = snapshot.captured_on;
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
const output = path.join(values.output, year, capturedOn, "WQ4");
await mkdir(output, { recursive: true });

const curl = process.platform === "win32" ? "curl.exe" : "curl";
const failures = [];
let sessionDir;
let sessionCookies;
async function session() {
  if (sessionCookies) return sessionCookies;
  sessionDir ??= await mkdtemp(path.join(tmpdir(), "wqmis-wq4-"));
  const cookies = path.join(sessionDir, "cookies.txt");
  await run(curl, ["--silent", "--show-error", "--fail", "--max-time", "25", "--cookie-jar", cookies,
    "--output", path.join(sessionDir, "report.html"), `${reports}/Report_p`]);
  await run(curl, ["--silent", "--show-error", "--fail", "--max-time", "25", "--cookie", cookies,
    "--cookie-jar", cookies, "--referer", `${reports}/Report_p`, "--header", "X-Requested-With: XMLHttpRequest",
    "--output", path.join(sessionDir, "partial.html"), "--data", "type=1", `${reports}/Load_ParameterRpt`]);
  sessionCookies = cookies;
  return sessionCookies;
}

function requestBody(parameterId) {
  const body = new URLSearchParams({ draw: "1", start: "0", length: "50", "order[0][column]": "1",
    "order[0][dir]": "asc", "search[value]": "", "search[regex]": "false" });
  for (const [key, value] of Object.entries({ fy: year, stid: "15", dtid: "0", blid: "0", gpid: "0", ParameterId: parameterId })) {
    body.set(key, enCriptedAES(value));
  }
  ["0", "1", ...Object.keys(metrics)].forEach((column, index) => {
    const properties = { data: column, name: index < 2 ? "" : column, searchable: "false",
      orderable: "false", "search][value": "", "search][regex": "false" };
    for (const [key, value] of Object.entries(properties)) body.set(`columns[${index}][${key}]`, value);
  });
  return body.toString();
}

async function save(file, content) {
  const temporary = `${file}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(content, null, 2)}\n`);
  await rename(temporary, file);
}

async function collect(parameterId) {
  const file = path.join(output, `${parameterId}.json`);
  try {
    const checkpoint = JSON.parse(await readFile(file, "utf8"));
    if (checkpoint.parameter_id !== parameterId || checkpoint.financial_year !== year || checkpoint.captured_on !== capturedOn) {
      throw Error("Unexpected checkpoint scope");
    }
    return checkpoint;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  if (today !== capturedOn) throw Error("A historical capture needs a saved response");
  const cookies = await session();
  const { stdout } = await run(curl, ["--silent", "--show-error", "--fail", "--max-time", "25",
    "--cookie", cookies, "--referer", `${reports}/Report_p`, "--header", "X-Requested-With: XMLHttpRequest",
    "--data", requestBody(parameterId), endpoint], { maxBuffer: 1024 * 1024 });
  const response = JSON.parse(stdout);
  const checkpoint = {
    financial_year: year, captured_on: capturedOn, parameter_id: parameterId,
    source_url: endpoint, response_sha256: createHash("sha256").update(stdout).digest("hex"),
    records_total: response.recordsTotal, records_filtered: response.recordsFiltered, data: response.data,
  };
  normalize(checkpoint);
  await save(file, checkpoint);
  return checkpoint;
}

function normalize(checkpoint) {
  const { data, records_total: total, records_filtered: filtered } = checkpoint;
  const rows = new Map(data.map(row => [String(row.DistrictId), row]));
  if (total !== 31 || filtered !== 31 || data.length !== 31 || rows.size !== 31) {
    throw Error("WQ4 district count differs from the government response total");
  }
  return districts.map(({ district_id, district }) => {
    const row = rows.get(district_id);
    if (row?.StateId !== 15 || row.BlockId !== 0 || row.GramPanchayatId !== 0 || row.VillageId !== 0 ||
        Object.keys(metrics).some(key => !Number.isSafeInteger(row[key]) || row[key] < 0)) {
      throw Error(`Unexpected district scope or metric in ${district}`);
    }
    return { district_id, district, metrics: Object.fromEntries(Object.entries(metrics).map(([key, name]) => [name, row[key]])) };
  });
}

const results = [];
const imports = [];
try {
  for (const [id, name] of parameters) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        await pause(450 * attempt);
        const checkpoint = await collect(id);
        const records = normalize(checkpoint);
        const totals = Object.fromEntries(Object.values(metrics).map(key =>
          [key, records.reduce((sum, row) => sum + row.metrics[key], 0)]));
        results.push({ id, name, records_total: checkpoint.records_total, totals, records });
        console.log(`WQ4 ${name}: ${records.length} government district rows`);
        if (values.import) {
          try {
            const archived = await archiveWqmisRows("WQ4", checkpoint.data.map(row => ({
              source_record_id: `district-parameter:${year}:${capturedOn}:15:${id}:${row.DistrictId}`,
              raw_data: {
                state: snapshot.state, financial_year: year, captured_on: capturedOn, parameter_id: id,
                parameter: name, source_url: endpoint, report_records_total: checkpoint.records_total,
                ...(checkpoint.response_sha256 && { response_sha256: checkpoint.response_sha256 }),
                district_report_row: row,
              },
            })));
            imports.push({ parameter: name, ...archived });
            console.log(`WQ4 ${name}: ${archived.verified} archive rows verified, ${archived.inserted} inserted`);
          } catch (error) {
            imports.push({ parameter: name, error: error.message });
            console.error(`WQ4 ${name} archive: ${error.message}`);
            process.exitCode = 1;
          }
        }
        break;
      } catch (error) {
        const reason = error.stderr?.trim() || String(error.message).slice(0, 200);
        failures.push({ parameter: name, attempt, reason });
        console.error(`WQ4 ${name} attempt ${attempt}: ${reason}`);
      }
    }
  }
  await save(path.join(output, "districts.json"), { financial_year: year, captured_on: capturedOn,
    state: snapshot.state, source_url: endpoint, parameters: results, failures });
  if (values.import) await save(path.join(output, "imports.json"), imports);
  if (results.length !== parameters.length) process.exitCode = 1;
} finally {
  if (sessionDir) {
    await Promise.all(["cookies.txt", "report.html", "partial.html"].map(file => rm(path.join(sessionDir, file), { force: true })));
    await rmdir(sessionDir);
  }
}
