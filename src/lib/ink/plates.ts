import { createShaderRenderer } from "./press";
import { measureLuminanceRange } from "./range";
import { inkFragment } from "./shaders";

const LUMINANCE_SAMPLE_SIZE_PX = 96;

type Press = NonNullable<ReturnType<typeof createShaderRenderer>>;
interface Plate {
  texture: WebGLTexture;
  generation: number;
  range: ReturnType<typeof sample>;
  users: number;
}

const plates = new Map<string, Plate>();
let shared: Press | null | undefined;

function sample(img: HTMLImageElement) {
  const buf = document.createElement("canvas");
  buf.width = buf.height = LUMINANCE_SAMPLE_SIZE_PX;
  const ctx = buf.getContext("2d", { willReadFrequently: true });
  if (ctx === null) {
    return measureLuminanceRange(new Uint8Array());
  }
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, buf.width, buf.height);
  ctx.drawImage(img, 0, 0, buf.width, buf.height);
  return measureLuminanceRange(
    ctx.getImageData(0, 0, buf.width, buf.height).data,
  );
}

/**
 * Get one renderer that prints every picture on this page.
 *
 * @returns Shared renderer, or null when this device has no WebGL2.
 */
export function inkPress() {
  shared ??= createShaderRenderer(inkFragment);
  return shared;
}

/**
 * Hold a picture's texture while a canvas prints it.
 *
 * Canvases that show one source share one texture.
 *
 * @param press - Renderer in its ready state.
 * @param img - Loaded image.
 * @returns `load` to select this picture for a next print, and `release` to let go of its texture.
 */
export function takePlate(press: Press, img: HTMLImageElement) {
  const key = img.src;
  const plate = plates.get(key) ?? {
    texture: press.upload(img),
    generation: press.generation(),
    range: sample(img),
    users: 0,
  };
  plate.users++;
  plates.set(key, plate);
  return {
    load: () => {
      if (plate.generation !== press.generation()) {
        plate.texture = press.upload(img);
        plate.generation = press.generation();
      }
      press.use(plate.texture);
      press.setVec3Uniform("uRange", plate.range);
    },
    release: () => {
      plate.users--;
      if (plate.users === 0) {
        plates.delete(key);
        press.free(plate.texture);
        if (plates.size === 0) {
          press.shrink();
        }
      }
    },
  };
}
