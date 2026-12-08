import { createCipheriv } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const run = promisify(execFile);

const base = "https://ejalshakti.gov.in/WQMIS/Report/";
const year = "2026-2027";

// Match the report's public frmValidate.js form encoding.
function encode(value) {
  const publicFormKey = Buffer.from("8080808080808080");
  const cipher = createCipheriv("aes-128-cbc", publicFormKey, publicFormKey);
  return Buffer.concat([cipher.update(String(value)), cipher.final()]).toString("base64");
}

export async function openReport() {
  const cookies = new Map();
  async function request(path, body) {
    for (let attempt = 1; ; attempt++) {
      await pause(350 * attempt);
      const headers = { referer: base + "Report_L", cookie: [...cookies.values()].join("; ") };
      if (body) headers["X-Requested-With"] = "XMLHttpRequest";
      let response;
      try {
        const args = ["--silent", "--show-error", "--include", "--max-time", "30"];
        for (const [name, value] of Object.entries(headers)) if (value) args.push("-H", name + ": " + value);
        if (body) args.push("--data", body.toString());
        const { stdout } = await run("curl", [...args, base + path], { maxBuffer: 8 * 1024 * 1024 });
        const message = stdout.replace(/^HTTP\/\S+ 200 Connection established\r?\n\r?\n/i, "");
        const separator = /\r?\n\r?\n/.exec(message);
        if (!separator) throw new Error("Missing HTTP headers");
        const [statusLine, ...lines] = message.slice(0, separator.index).split(/\r?\n/);
        const fields = new Headers();
        for (const line of lines) {
          const colon = line.indexOf(":");
          if (colon > 0) fields.append(line.slice(0, colon), line.slice(colon + 1).trim());
        }
        response = new Response(message.slice(separator.index + separator[0].length), {
          status: Number(statusLine.split(" ")[1]), headers: fields });
        if (response.status >= 500) throw new Error("HTTP " + response.status);
      } catch (error) {
        console.error(path, "attempt", attempt, error.message);
        if (attempt === 3) throw error;
        continue;
      }
      if (!response.ok) throw new Error(path + " HTTP " + response.status + " " + (response.headers.get("location") ?? ""));
      for (const cookie of response.headers.getSetCookie()) {
        const pair = cookie.split(";")[0];
        cookies.set(pair.split("=")[0], pair);
      }
      return response;
    }
  }
  await (await request("Report_L")).text();
  const component = await (await request("LoadRpt1", new URLSearchParams({ type: "4", subcat: "0" }))).text();
  const columns = ["0", "1", ...Array.from(component.slice(component.indexOf('"columns":'), component.indexOf("ajaxindicatorstop();", component.indexOf('"columns":'))).matchAll(/["']?data["']?\s*:\s*"([\w]+)"\s*,\s*["']?name["']?\s*:/g), match => match[1])];
  if (columns.length !== 31) throw new Error("Unexpected WQ1 columns: " + columns.length);
  return async function rows(district, block = 0, panchayat = 0) {
    const all = [];
    let expected;
    do {
      const body = new URLSearchParams({ draw: "1", start: String(all.length), length: "50",
        "order[0][column]": "1", "order[0][dir]": "asc", "search[value]": "", "search[regex]": "false" });
      for (const [key, value] of Object.entries({ fy: year, stid: 15, dtid: district, blid: block,
        gpid: panchayat, schemetype: "1,2,3", sourcetype: 3 })) body.set(key, encode(value));
      columns.forEach((column, index) => {
        for (const [field, value] of Object.entries({ data: column, name: index < 2 ? "" : column,
          searchable: "false", orderable: index < 2 ? "true" : "false", "search][value": "", "search][regex": "false" }))
          body.set("columns[" + index + "][" + field + "]", value);
      });
      const result = await (await request("get_report_sources", body)).json();
      const count = Number(result.recordsFiltered);
      if (!Number.isSafeInteger(count) || count < 0 || (expected !== undefined && expected !== count) ||
          !Array.isArray(result.data) || (!result.data.length && all.length < count)) throw new Error("Incomplete WQ1 page");
      expected = count;
      all.push(...result.data);
    } while (all.length < expected);
    if (all.length !== expected) throw new Error("WQ1 pagination count mismatch");
    return all;
  };
}
