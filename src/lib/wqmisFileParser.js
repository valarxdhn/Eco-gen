import * as XLSX from "xlsx";
import { suggestColumnMapping } from "./wqmisNormalizer.js";

function parseCsvLine(line) {
  const cells = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function decodeHtmlEntities(str) {
  return str
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseHtmlTableRows(htmlText) {
  const tableMatch = htmlText.match(/<table[\s\S]*?<\/table>/i);
  if (!tableMatch) return { headers: [], rows: [] };

  const trMatches = [...tableMatch[0].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
  if (trMatches.length < 2) return { headers: [], rows: [] };

  const extractCells = (trHtml) =>
    [...trHtml.matchAll(/<(?:th|td)[^>]*>([\s\S]*?)<\/(?:th|td)>/gi)].map((m) =>
      decodeHtmlEntities(m[1])
    );

  const headers = extractCells(trMatches[0][1]).filter(Boolean);
  const rows = [];
  for (let i = 1; i < trMatches.length; i++) {
    const cells = extractCells(trMatches[i][1]);
    if (cells.length === 0 || cells.every((c) => !c)) continue;
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cells[idx] ?? "";
    });
    rows.push(obj);
  }
  return { headers, rows };
}

/**
 * Parse uploaded WQMIS Excel (.xlsx / .xls), HTML-Excel (from ExportToExcel),
 * or CSV buffer/text into headers, row objects, and suggested column mapping.
 *
 * @param {Buffer} buffer
 * @param {string} filename
 */
export function parseWqmisUpload(buffer, filename = "upload.csv") {
  const lower = filename.toLowerCase();
  const textPreview = buffer.slice(0, 512).toString("utf8");

  // 1. WQMIS /Report/ExportToExcel produces HTML tables inside .xls files
  if (/<table|<html/i.test(textPreview)) {
    const { headers, rows } = parseHtmlTableRows(buffer.toString("utf8"));
    return {
      format: "html-excel",
      headers,
      rows,
      suggestedMapping: suggestColumnMapping(headers),
    };
  }

  // 2. Binary Excel (.xlsx / .xls)
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    const wb = XLSX.read(buffer, { type: "buffer" });
    const firstSheet = wb.SheetNames[0];
    if (!firstSheet) {
      return { format: "xlsx", headers: [], rows: [], suggestedMapping: {} };
    }
    const sheet = wb.Sheets[firstSheet];
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
    const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
    return {
      format: "xlsx",
      headers,
      rows,
      suggestedMapping: suggestColumnMapping(headers),
    };
  }

  // 3. CSV text
  const text = buffer.toString("utf8");
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("#"));
  if (lines.length < 2) {
    return { format: "csv", headers: [], rows: [], suggestedMapping: {} };
  }
  const headers = parseCsvLine(lines[0]);
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = parseCsvLine(lines[i]);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? "";
    });
    rows.push(obj);
  }
  return {
    format: "csv",
    headers,
    rows,
    suggestedMapping: suggestColumnMapping(headers),
  };
}
