import { err, errAsync, ok, ResultAsync } from "neverthrow";
import {
  SHARE_HEIGHT_PX,
  SHARE_WIDTH_PX,
} from "#lib/content/share-picture.ts";

const QUALITY = 0.86;
const MAX_SIDE_PX = 4096;
const MAX_FILE_MB = 40;
const UNREADABLE =
  "This browser cannot open that picture. Try a PNG or JPEG.";
const TOO_LARGE = `Choose a picture below ${MAX_FILE_MB} MB.`;

/** Part of a picture, in percent of its size. */
export interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

async function load(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

async function open(file: Blob) {
  const src = URL.createObjectURL(file);
  const img = await load(src).catch(() => undefined);
  if (img === undefined) {
    URL.revokeObjectURL(src);
    return undefined;
  }
  return { src, width: img.naturalWidth, height: img.naturalHeight };
}

/**
 * Open a picture from a visitor's device.
 *
 * @param file - Chosen or dropped file.
 * @returns Address and size in pixels, or a message when a file is
 * too large or this browser cannot open it.
 */
export function openPicture(file: Blob) {
  if (file.size > MAX_FILE_MB * 1_000_000) {
    return errAsync(TOO_LARGE);
  }
  return ResultAsync.fromPromise(open(file), () => UNREADABLE).andThen(
    (picture) =>
      picture === undefined ? err(UNREADABLE) : ok(picture),
  );
}

/**
 * Let go of a picture that `openPicture` opened.
 *
 * @param src - Its address. Other addresses are left alone.
 */
export function closePicture(src: string | undefined) {
  if (src?.startsWith("blob:") === true) {
    URL.revokeObjectURL(src);
  }
}

async function draw(src: string, area: CropArea, maxWidth: number) {
  const img = await load(src);
  const w = (img.naturalWidth * area.width) / 100;
  const h = (img.naturalHeight * area.height) / 100;
  const scale = Math.min(1, maxWidth / w, MAX_SIDE_PX / h);
  const el = document.createElement("canvas");
  el.width = Math.round(w * scale);
  el.height = Math.round(h * scale);
  el.getContext("2d")?.drawImage(
    img,
    (img.naturalWidth * area.x) / 100,
    (img.naturalHeight * area.y) / 100,
    w,
    h,
    0,
    0,
    el.width,
    el.height,
  );
  const data = el.toDataURL("image/webp", QUALITY);
  return { src: data, width: el.width, height: el.height };
}

/**
 * Cut a picture to its chosen part and shrink it for a page.
 *
 * @param src - Address of an opened picture.
 * @param area - Part to keep.
 * @param maxWidth - Widest result in pixels.
 * @returns Source text with its size in pixels, or a message when
 * cutting fails.
 */
export function cropPicture(
  src: string,
  area: CropArea,
  maxWidth: number,
) {
  // a browser answers with empty data when a canvas fails.
  return ResultAsync.fromPromise(
    draw(src, area, maxWidth),
    () => UNREADABLE,
  ).andThen((picture) =>
    picture.src.startsWith("data:image/")
      ? ok(picture)
      : err(UNREADABLE),
  );
}

/**
 * Shrink a whole picture for a page and keep its shape.
 *
 * @param src - Address of an opened picture.
 * @param maxWidth - Widest result in pixels.
 * @returns Source text with its size in pixels, or a message when
 * shrinking fails.
 */
export const wholePicture = (src: string, maxWidth: number) =>
  cropPicture(src, { x: 0, y: 0, width: 100, height: 100 }, maxWidth);

export function makeSharePicture(src: string) {
  return ResultAsync.fromPromise(
    load(src).then((img) => {
      const el = document.createElement("canvas");
      el.width = SHARE_WIDTH_PX;
      el.height = SHARE_HEIGHT_PX;
      const scale = Math.max(
        el.width / img.naturalWidth,
        el.height / img.naturalHeight,
      );
      const w = img.naturalWidth * scale;
      const h = img.naturalHeight * scale;
      el.getContext("2d")?.drawImage(
        img,
        (el.width - w) / 2,
        (el.height - h) / 2,
        w,
        h,
      );
      return el.toDataURL("image/jpeg", QUALITY);
    }),
    () => UNREADABLE,
  ).andThen((data) =>
    data.startsWith("data:image/jpeg;") ? ok(data) : err(UNREADABLE),
  );
}
