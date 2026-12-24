import { createPixelCopier } from "./pixels";

const LINK_POLL_MS = 16;
const vertex = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;

type Vec3 = [number, number, number];
type Vec4 = [...Vec3, number];
interface Size {
  width: number;
  height: number;
}

function link(gl: WebGL2RenderingContext, frag: string) {
  const program = gl.createProgram();
  const stages = new Map([
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, frag],
  ]);
  for (const [type, src] of stages) {
    const shader = gl.createShader(type);
    if (shader !== null) {
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
  }
  gl.linkProgram(program);
  return program;
}

/** Drawing controls of a shader. */
export type ShaderRenderer = NonNullable<
  ReturnType<typeof createShaderRenderer>
>;

/**
 * Create a WebGL2 renderer that many canvases share.
 *
 * Its shader compiles in parallel where a browser supports that. Watchers run
 * each time this renderer becomes ready, fails or recovers from a lost context.
 * A recovery raises its generation, and textures from before are gone.
 *
 * @param fragment - GLSL ES 3.00 fragment shader source.
 * @returns Drawing controls, or null when this device has no WebGL2.
 */
export function createShaderRenderer(fragment: string) {
  const surface = document.createElement("canvas");
  const gl = surface.getContext("webgl2", {
    antialias: false,
    depth: false,
    premultipliedAlpha: false,
  });
  if (gl === null) {
    return null;
  }

  let parallel = gl.getExtension("KHR_parallel_shader_compile");
  const watchers = new Set<() => void>();
  const uniforms = new Map<string, WebGLUniformLocation | null>();
  let program = link(gl, fragment);
  let state: "waiting" | "ready" | "failed" = "waiting";
  let poll: ReturnType<typeof setTimeout> | undefined;
  let generation = 0;
  // firefox for android shows one picture on another canvas when both use
  // drawImage on this shared surface. a likely cause is its gpu copy path in
  // https://bugzilla.mozilla.org/show_bug.cgi?id=1163426
  const copyPixels = CSS.supports("-moz-appearance", "none")
    ? createPixelCopier(gl)
    : undefined;

  const settle = () => {
    if (gl.isContextLost()) {
      return;
    }
    if (
      parallel !== null &&
      gl.getProgramParameter(
        program,
        parallel.COMPLETION_STATUS_KHR,
      ) !== true
    ) {
      poll = setTimeout(settle, LINK_POLL_MS);
      return;
    }
    const linked =
      gl.getProgramParameter(program, gl.LINK_STATUS) === true;
    state = linked ? "ready" : "failed";
    if (linked) {
      gl.useProgram(program);
    }
    for (const wake of watchers) {
      wake();
    }
  };
  surface.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    clearTimeout(poll);
    state = "waiting";
  });
  surface.addEventListener("webglcontextrestored", () => {
    uniforms.clear();
    generation++;
    parallel = gl.getExtension("KHR_parallel_shader_compile");
    program = link(gl, fragment);
    settle();
  });
  settle();

  const at = (name: string) => {
    if (!uniforms.has(name)) {
      uniforms.set(name, gl.getUniformLocation(program, name));
    }
    return uniforms.get(name) ?? null;
  };

  return {
    state: () => state,
    generation: () => generation,
    watch: (wake: () => void) => {
      watchers.add(wake);
      return () => {
        watchers.delete(wake);
      };
    },
    upload: (img: HTMLImageElement) => {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_WRAP_S,
        gl.CLAMP_TO_EDGE,
      );
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_WRAP_T,
        gl.CLAMP_TO_EDGE,
      );
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        img,
      );
      return texture;
    },
    use: (texture: WebGLTexture) =>
      gl.bindTexture(gl.TEXTURE_2D, texture),
    free: (texture: WebGLTexture) => gl.deleteTexture(texture),
    setFloatUniform: (name: string, value: number) =>
      gl.uniform1f(at(name), value),
    setVec2Uniform: (name: string, x: number, y: number) =>
      gl.uniform2f(at(name), x, y),
    setVec3Uniform: (name: string, vector: Vec3) =>
      gl.uniform3f(at(name), ...vector),
    setVec4Uniform: (name: string, vector: Vec4) =>
      gl.uniform4f(at(name), ...vector),
    print: (ctx: CanvasRenderingContext2D, { width, height }: Size) => {
      if (surface.width < width) {
        surface.width = width;
      }
      if (surface.height < height) {
        surface.height = height;
      }
      const dst = ctx.canvas;
      if (dst.width !== width || dst.height !== height) {
        dst.width = width;
        dst.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (copyPixels !== undefined) {
        copyPixels(ctx);
        return;
      }
      const top = surface.height - height;
      // replace old pixels, because a picture may be see-through.
      ctx.globalCompositeOperation = "copy";
      ctx.drawImage(
        surface,
        0,
        top,
        width,
        height,
        0,
        0,
        width,
        height,
      );
    },
    shrink: () => {
      surface.width = 1;
      surface.height = 1;
    },
    // browsers allow few contexts, and drop our oldest one beyond that.
    destroy: () => {
      clearTimeout(poll);
      watchers.clear();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
