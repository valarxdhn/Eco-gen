export const ALLOWED_REPORT_IMAGE_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export const ALLOWED_LAB_DOC_MIMES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
];

export const MAX_REPORT_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB
export const MAX_LAB_DOC_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Sanitize an uploaded filename to safe ASCII characters.
 * @param {string} filename
 * @returns {string}
 */
export function sanitizeFilename(filename) {
  if (typeof filename !== "string" || !filename.trim()) {
    return "upload.bin";
  }
  const base = filename.split(/[\\/]/).pop() || "upload.bin";
  const cleaned = base
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "_")
    .replace(/_{2,}/g, "_")
    .slice(0, 80);
  return cleaned || "upload.bin";
}

/**
 * Validate an uploaded file's MIME type and size.
 * @param {File | { type: string, size: number, name: string }} file
 * @param {string[]} allowedMimes
 * @param {number} maxBytes
 * @returns {{ ok: true, safeName: string } | { ok: false, error: string }}
 */
export function validateUploadFile(file, allowedMimes, maxBytes) {
  if (!file) {
    return { ok: false, error: "No file provided." };
  }
  if (!allowedMimes.includes(file.type)) {
    return {
      ok: false,
      error: `Unsupported file type "${file.type || "unknown"}". Allowed: ${allowedMimes.join(", ")}.`,
    };
  }
  if (file.size <= 0 || file.size > maxBytes) {
    const mb = (maxBytes / (1024 * 1024)).toFixed(1);
    return {
      ok: false,
      error: `File size must be between 1 byte and ${mb} MB.`,
    };
  }
  return { ok: true, safeName: sanitizeFilename(file.name) };
}

/** Check the bytes as well as the client supplied MIME label before Storage writes. */
export async function validateUploadSignature(file) {
  if (!file || typeof file.arrayBuffer !== "function") return false;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const starts = (...signature) => signature.every((byte, index) => bytes[index] === byte);
  if (file.type === "application/pdf") return starts(0x25, 0x50, 0x44, 0x46, 0x2d);
  if (file.type === "image/jpeg") return starts(0xff, 0xd8, 0xff);
  if (file.type === "image/png") return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  if (file.type === "image/webp") {
    return starts(0x52, 0x49, 0x46, 0x46) &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  }
  return false;
}
