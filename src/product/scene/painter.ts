import {
  blockFragment,
  blockVertex,
  groundFragment,
  PAGE_VERTICES,
  pageFragment,
  pageVertex,
  screenVertex,
} from "./shaders";

const SHARP_ANISOTROPY = 8;
const SCREEN_VERTICES = 4;

type Value = number | ReadonlyArray<number>;

function compile(gl: WebGL2RenderingContext, stages: [string, string]) {
  const program = gl.createProgram();
  const types = [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER];
  for (const [i, src] of stages.entries()) {
    const shader = gl.createShader(types[i] ?? gl.VERTEX_SHADER);
    if (shader !== null) {
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
  }
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true) {
    return undefined;
  }
  const spots = new Map<string, WebGLUniformLocation | null>();
  return (values: Record<string, Value>) => {
    gl.useProgram(program);
    for (const [name, val] of Object.entries(values)) {
      if (!spots.has(name)) {
        spots.set(name, gl.getUniformLocation(program, name));
      }
      const spot = spots.get(name) ?? null;
      const list = typeof val === "number" ? [val] : val;
      if (list.length === 1) {
        gl.uniform1fv(spot, list);
      } else if (list.length === 2) {
        gl.uniform2fv(spot, list);
      } else {
        gl.uniform3fv(spot, list);
      }
    }
  };
}

/** Numbers that a shader reads, by name. */
type Values = Record<string, Value>;

/**
 * Prepare a WebGL2 context for pages and our name.
 *
 * Call this again after a browser gives a lost context back, because
 * everything from before is gone.
 *
 * @param gl - Context of a visible canvas.
 * @returns Drawing steps that share this context, or undefined when a
 * device refuses one of our shaders.
 */
export function createPainter(gl: WebGL2RenderingContext) {
  const page = compile(gl, [pageVertex, pageFragment]);
  const ground = compile(gl, [screenVertex, groundFragment]);
  const block = compile(gl, [blockVertex, blockFragment]);
  if (
    page === undefined ||
    block === undefined ||
    ground === undefined
  ) {
    return undefined;
  }
  const solid = gl.createVertexArray();
  const corners = gl.createBuffer();
  let count = 0;
  gl.bindVertexArray(solid);
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  return {
    // give an earlier texture to replace its picture.
    load(
      src: HTMLImageElement | HTMLCanvasElement,
      texture = gl.createTexture(),
    ) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        src,
      );
      gl.generateMipmap(gl.TEXTURE_2D);
      if (sharp !== null) {
        gl.texParameterf(
          gl.TEXTURE_2D,
          sharp.TEXTURE_MAX_ANISOTROPY_EXT,
          SHARP_ANISOTROPY,
        );
      }
      return texture;
    },
    ground(values: Values) {
      const { drawingBufferWidth, drawingBufferHeight } = gl;
      gl.viewport(0, 0, drawingBufferWidth, drawingBufferHeight);
      ground(values);
      gl.disable(gl.DEPTH_TEST);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, SCREEN_VERTICES);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
    },
    page(texture: WebGLTexture, values: Values) {
      page(values);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, PAGE_VERTICES);
    },
    shape(points: Float32Array<ArrayBuffer>) {
      count = points.length / 4;
      gl.bindBuffer(gl.ARRAY_BUFFER, corners);
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    },
    blocks(values: Values) {
      block(values);
      gl.bindVertexArray(solid);
      gl.drawArrays(gl.TRIANGLES, 0, count);
      gl.bindVertexArray(null);
    },
  };
}
