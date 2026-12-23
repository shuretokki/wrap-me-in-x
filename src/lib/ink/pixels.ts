const CHANNELS = 4;

/** Part of a canvas, in whole pixels from its top left corner. */
export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Copy a finished drawing to other canvases, pixel by pixel.
 *
 * Each copy is complete when this call returns, before a next drawing
 * replaces its source.
 *
 * @param gl - Context that holds a finished drawing in its bottom left corner.
 * @returns Function that fills one area of a target canvas.
 */
export function createPixelCopier(gl: WebGL2RenderingContext) {
  const prints = new WeakMap<
    CanvasRenderingContext2D,
    ImageData
  >();
  let rows = new Uint8Array();
  return (ctx: CanvasRenderingContext2D, area: Area) => {
    const { width, height } = ctx.canvas;
    const stride = area.width * CHANNELS;
    if (rows.length < stride * area.height) {
      rows = new Uint8Array(width * height * CHANNELS);
    }
    gl.readPixels(
      area.x,
      height - area.y - area.height,
      area.width,
      area.height,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      rows,
    );
    let print = prints.get(ctx);
    if (print?.width !== width || print.height !== height) {
      print = ctx.createImageData(width, height);
      prints.set(ctx, print);
    }
    for (let y = 0; y < area.height; y++) {
      const from = (area.height - 1 - y) * stride;
      print.data.set(
        rows.subarray(from, from + stride),
        ((area.y + y) * width + area.x) * CHANNELS,
      );
    }
    ctx.putImageData(
      print,
      0,
      0,
      area.x,
      area.y,
      area.width,
      area.height,
    );
  };
}
