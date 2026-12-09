import sharp from "sharp";
import { geminiProvider } from "./providers/gemini.js";
import { CommunityReportCreateSchema } from "../schemas.js";
import {
  validateUploadFile,
  validateUploadSignature,
  ALLOWED_REPORT_IMAGE_MIMES,
  MAX_REPORT_IMAGE_BYTES,
} from "../upload.js";

const reasons = {
  relevant: [
    "Visible details appear consistent with the report.",
    "ಚಿತ್ರದಲ್ಲಿ ಕಾಣುವ ವಿವರಗಳು ವರದಿಗೆ ಹೊಂದಿಕೆಯಾಗುತ್ತವೆ.",
  ],
  uncertain: [
    "The visible details are insufficient to assess this concern.",
    "ಈ ಸಮಸ್ಯೆಯನ್ನು ನಿರ್ಧರಿಸಲು ಚಿತ್ರದಲ್ಲಿನ ವಿವರಗಳು ಸಾಕಾಗುವುದಿಲ್ಲ.",
  ],
  unrelated: [
    "The main subject appears different from the reported concern.",
    "ಚಿತ್ರದ ಮುಖ್ಯ ವಿಷಯ ವರದಿಯ ಸಮಸ್ಯೆಗಿಂತ ಭಿನ್ನವಾಗಿ ಕಾಣುತ್ತದೆ.",
  ],
};
const observations = {
  debris: [
    "Material is visible in or beside water.",
    "ನೀರಿನಲ್ಲಿ ಅಥವಾ ನೀರಿನ ಬಳಿ ವಸ್ತುಗಳು ಕಾಣುತ್ತವೆ.",
  ],
  colour: [
    "The water appears discoloured or cloudy.",
    "ನೀರು ಬಣ್ಣ ಬದಲಾದಂತೆ ಅಥವಾ ಮಸುಕಾಗಿ ಕಾಣುತ್ತದೆ.",
  ],
  foam: ["Foam is visible on the surface.", "ಮೇಲ್ಮೈಯಲ್ಲಿ ನೊರೆ ಕಾಣುತ್ತದೆ."],
  infrastructure: [
    "Water supply or drainage infrastructure is visible.",
    "ನೀರು ಸರಬರಾಜು ಅಥವಾ ಒಳಚರಂಡಿ ವ್ಯವಸ್ಥೆ ಕಾಣುತ್ತದೆ.",
  ],
  water: ["Water is visible in the scene.", "ಚಿತ್ರದಲ್ಲಿ ನೀರು ಕಾಣುತ್ತದೆ."],
  food: ["Food or produce is visible.", "ಆಹಾರ ಅಥವಾ ಹಣ್ಣು ತರಕಾರಿಗಳು ಕಾಣುತ್ತವೆ."],
  interior: ["An indoor scene is visible.", "ಕಟ್ಟಡದ ಒಳಭಾಗ ಕಾಣುತ್ತದೆ."],
  animal: ["An animal is visible.", "ಪ್ರಾಣಿ ಕಾಣುತ್ತದೆ."],
  vehicle: ["A vehicle is visible.", "ವಾಹನ ಕಾಣುತ್ತದೆ."],
  document: [
    "The image shows a document or screen.",
    "ಚಿತ್ರದಲ್ಲಿ ದಾಖಲೆ ಅಥವಾ ಪರದೆ ಕಾಣುತ್ತದೆ.",
  ],
  other: [
    "The image shows a different subject.",
    "ಚಿತ್ರದಲ್ಲಿ ಬೇರೆ ವಿಷಯ ಕಾಣುತ್ತದೆ.",
  ],
  unclear: [
    "The subject is difficult to distinguish.",
    "ಚಿತ್ರದ ವಿಷಯವನ್ನು ಗುರುತಿಸಲು ಕಷ್ಟವಾಗುತ್ತದೆ.",
  ],
};
const schema = {
  type: "object",
  properties: {
    status: { type: "string", enum: Object.keys(reasons) },
    observation: { type: "string", enum: Object.keys(observations) },
  },
  required: ["status", "observation"],
};
const invalid = () =>
  Object.assign(new Error("Invalid photo check input."), { status: 400 });
export async function checkReportPhoto(
  form,
  { apiKey, signal, inspect = geminiProvider.inspectPhoto },
) {
  const details = CommunityReportCreateSchema.pick({
    category: true,
    description: true,
  }).safeParse({
    category: form.get("category"),
    description: form.get("description"),
  });
  const file = form.get("image");
  if (
    !details.success ||
    !validateUploadFile(
      file,
      ALLOWED_REPORT_IMAGE_MIMES,
      MAX_REPORT_IMAGE_BYTES,
    ).ok ||
    !(await validateUploadSignature(file))
  )
    throw invalid();
  if (!apiKey) throw new Error("Photo check unavailable.");
  let image;
  try {
    image = await sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 25000000,
    })
      .rotate()
      .resize({
        width: 960,
        height: 960,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 78 })
      .toBuffer();
  } catch {
    throw invalid();
  }
  const i = form.get("language") === "kn" ? 1 : 0;
  // A near-uniform image has no reliable subject to compare with the report.
  const { channels } = await sharp(image).stats();
  if (channels.every(channel => channel.stdev < 4)) {
    return {status: "uncertain", reason: reasons.uncertain[i], observations: observations.unclear[i]};
  }
  async function assess() {
    const attempt = AbortSignal.timeout(15000);
    const response = await inspect({
      ...details.data, apiKey, image, schema,
      signal: signal ? AbortSignal.any([signal, attempt]) : attempt,
    });
    const parsed = JSON.parse(response.text);
    if (!Object.hasOwn(reasons, parsed?.status) || !Object.hasOwn(observations, parsed?.observation))
      throw new SyntaxError("Invalid assessment.");
    return parsed;
  }
  let assessment;
  try {
    assessment = await assess();
  } catch (error) {
    const transient = [500,502,503,504].includes(error.status) ||
      ["SyntaxError","TimeoutError","AbortError"].includes(error.name);
    if (!transient || signal?.aborted) throw error;
    assessment = await assess();
  }
  const observation = assessment.observation;
  const status = observation === "unclear" ? "uncertain" : assessment.status;
  return {
    status,
    reason: reasons[status][i],
    observations: observations[observation][i],
  };
}
