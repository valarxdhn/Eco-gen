import sharp from "sharp";
import { validateUploadFile, validateUploadSignature, ALLOWED_REPORT_IMAGE_MIMES, MAX_REPORT_IMAGE_BYTES } from "../upload.js";

export async function checkReportPhoto(form) {
  const file=form.get("image");
  try {
    if (!file || !validateUploadFile(file,ALLOWED_REPORT_IMAGE_MIMES,MAX_REPORT_IMAGE_BYTES).ok ||
        !(await validateUploadSignature(file))) throw Error();
    await sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:25000000}).resize(32,32).webp().toBuffer();
    return {status:"manual_review",reason:"Image format accepted. A moderator must review the report."};
  } catch {
    throw Object.assign(new Error("Invalid report photo."),{status:400});
  }
}
