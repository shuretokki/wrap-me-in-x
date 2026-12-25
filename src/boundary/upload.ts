import { imageDimensionsFromData } from "image-dimensions";
import { err, ok } from "neverthrow";
import type { Result } from "neverthrow";

export const MAX_UPLOAD_MB = 5;
export const MAX_IMAGE_BYTES = MAX_UPLOAD_MB * 1_000_000;
const MAX_SIDE_PX = 8192;
const INVALID_UPLOAD = "Choose a readable WebP, PNG or JPEG picture.";

interface Upload {
  type: "image/webp" | "image/png" | "image/jpeg";
  ext: "webp" | "png" | "jpg";
  width: number;
  height: number;
}

const UPLOAD_FORMATS = new Map<string, Pick<Upload, "type" | "ext">>([
  ["webp", { type: "image/webp", ext: "webp" }],
  ["png", { type: "image/png", ext: "png" }],
  ["jpeg", { type: "image/jpeg", ext: "jpg" }],
]);

/**
 * Check a picture's format and pixel dimensions from its header.
 *
 * @param bytes - Picture bytes from a browser or video service.
 * @returns Image format and dimensions, or an error message.
 */
export function checkUpload(bytes: Uint8Array): Result<Upload, string> {
  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    return err(`Choose a picture of ${MAX_UPLOAD_MB} MB or less.`);
  }
  const img = imageDimensionsFromData(bytes);
  const format = UPLOAD_FORMATS.get(img?.type ?? "");
  if (img === undefined || format === undefined) {
    return err(INVALID_UPLOAD);
  }
  const { width, height } = img;
  const fits = [width, height].every(
    (side) => side >= 1 && side <= MAX_SIDE_PX,
  );
  return fits
    ? ok({ ...format, width, height })
    : err(`Use 1 to ${MAX_SIDE_PX} pixels on each side.`);
}
