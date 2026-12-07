import * as XLSX from "xlsx";
import { suggestColumnMapping } from "./wqmisNormalizer.js";

export const MAX_WQMIS_IMPORT_ROWS = 25000;
const MAX_XLSX_EXPANDED_BYTES = 64 * 1024 * 1024;
const MAX_XLSX_ENTRIES = 5000;

function validateXlsxArchive(buffer) {
  const start = Math.max(0, buffer.length - 22 - 0xffff);
  let eocd = -1;
  for (let i = buffer.length - 22; i >= start; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0 || eocd + 22 > buffer.length) throw new Error("The XLSX archive is malformed.");
  const entries = buffer.readUInt16LE(eocd + 10);
  const directorySize = buffer.readUInt32LE(eocd + 12);
  const directoryOffset = buffer.readUInt32LE(eocd + 16);
  const directoryEnd = directoryOffset + directorySize;
  if (entries > MAX_XLSX_ENTRIES || directoryEnd > buffer.length || directoryOffset > eocd) {
    throw new Error("The XLSX archive exceeds supported structural limits.");
  }
  let position = directoryOffset;
  let expandedBytes = 0;
  for (let entry = 0; entry < entries; entry++) {
    if (position + 46 > directoryEnd || buffer.readUInt32LE(position) !== 0x02014b50) {
      throw new Error("The XLSX archive has an invalid directory entry.");
    }
    const flags = buffer.readUInt16LE(position + 8);
    if (flags & 0x1) throw new Error("Password-protected XLSX files are not supported.");
    expandedBytes += buffer.readUInt32LE(position + 24);
    if (expandedBytes > MAX_XLSX_EXPANDED_BYTES) {
      throw new Error("The XLSX expands beyond the 64 MB processing limit.");
    }
    position += 46 + buffer.readUInt16LE(position + 28) + buffer.readUInt16LE(position + 30) + buffer.readUInt16LE(position + 32);
    if (position > directoryEnd) throw new Error("The XLSX archive directory is malformed.");
  }
}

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
    if (!lower.endsWith(".xls")) throw new Error("HTML Excel exports must use the .xls extension.");
    const { headers, rows } = parseHtmlTableRows(buffer.toString("utf8"));
    if (rows.length > MAX_WQMIS_IMPORT_ROWS) throw new Error(`File exceeds the ${MAX_WQMIS_IMPORT_ROWS} row limit.`);
    return {
      format: "html-excel",
      headers,
      rows,
      suggestedMapping: suggestColumnMapping(headers),
    };
  }

  // 2. Binary Excel (.xlsx / .xls)
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    if (lower.endsWith(".xlsx")) validateXlsxArchive(buffer);
    const wb = XLSX.read(buffer, { type: "buffer" });
    const firstSheet = wb.SheetNames[0];
    if (!firstSheet) {
      return { format: "xlsx", headers: [], rows: [], suggestedMapping: {} };
    }
    const sheet = wb.Sheets[firstSheet];
    const range = sheet?.["!ref"] ? XLSX.utils.decode_range(sheet["!ref"]) : null;
    if (range && range.e.r + 1 > MAX_WQMIS_IMPORT_ROWS + 1) {
      throw new Error(`File exceeds the ${MAX_WQMIS_IMPORT_ROWS} row limit.`);
    }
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
  if (lines.length - 1 > MAX_WQMIS_IMPORT_ROWS) throw new Error(`File exceeds the ${MAX_WQMIS_IMPORT_ROWS} row limit.`);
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
