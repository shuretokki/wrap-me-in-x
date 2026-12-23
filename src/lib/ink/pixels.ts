const CHANNELS = 4;

/**
 * Copy a finished drawing to other canvases, pixel by pixel.
 *
 * Each copy is complete when this call returns, before a next drawing
 * replaces its source.
 *
 * @param gl - Context that holds a finished drawing in its bottom left corner.
 * @returns Function that fills a whole target canvas.
 */
export function createPixelCopier(gl: WebGL2RenderingContext) {
  const prints = new WeakMap<
    CanvasRenderingContext2D,
    ImageData
  >();
  let rows = new Uint8Array();
  return (ctx: CanvasRenderingContext2D) => {
    const { width, height } = ctx.canvas;
    const stride = width * CHANNELS;
    if (rows.length < stride * height) {
      rows = new Uint8Array(stride * height);
    }
    gl.readPixels(
      0,
      0,
      width,
      height,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      rows,
    );
    let print = prints.get(ctx);
    if (print?.width !== width || print.height !== height) {
      print = ctx.createImageData(width, height);
      prints.set(ctx, print);
    }
    for (let y = 0; y < height; y++) {
      const from = (height - 1 - y) * stride;
      print.data.set(
        rows.subarray(from, from + stride),
        y * stride,
      );
    }
    ctx.putImageData(print, 0, 0);
  };
}
