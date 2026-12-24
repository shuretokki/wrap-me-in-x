import { createPainter } from "./painter";
import {
  arcOf,
  mix,
  PAGE_RATIO,
  poseAt,
  restOnPages,
  RING_PAGES,
  RING_RADIUS,
  viewOf,
} from "./pose";
import type { Pose } from "./pose";
import { drawTitle } from "./title";
import { createTurn } from "./turn";

const FOCAL = 2.2;
const MAX_DENSITY = 2;
const MAX_PIXELS = 3_200_000;
const MAX_FRAME_SEC = 0.05;
const ENTRANCE_SEC = 1.5;
const FOLLOW_SPEED = 9;
const TINT_SPEED = 3.2;
const STILL = 0.0005;
const STRIP_REACH = 3;

type Color = [number, number, number];

interface Look {
  src: string;
  ground: readonly [number, number, number];
}

interface Options {
  heading: HTMLElement;
  looks: ReadonlyArray<Look>;
  /** Number of headlines beside a flat strip. */
  steps: number;
  onready: () => void;
  /** Called when a picture or our font cannot load. */
  onfail: () => void;
  onstep: (step: number) => void;
}

/** Controls of a running scene. */
export type Scene = NonNullable<ReturnType<typeof createScene>>;

/**
 * Draw pages on a ring round our name, and unroll it while scrolling.
 *
 * Frames stop while nothing changes. A lost graphics context comes
 * back by itself.
 *
 * @param canvas - Canvas that covers a whole screen.
 * @param options - Name, pages and what to tell a page about.
 * @returns Controls, or undefined when this device has no WebGL2.
 */
export function createScene(
  canvas: HTMLCanvasElement,
  options: Options,
) {
  const { heading, looks, steps, onready, onfail, onstep } = options;
  const context = canvas.getContext("webgl2", { alpha: false });
  if (context === null) {
    return undefined;
  }
  const gl = context;
  const root = document.documentElement;
  const system = matchMedia("(prefers-reduced-motion: reduce)");
  const letters = document.createElement("canvas");
  const pictures = looks.map(({ src }) => {
    const img = new Image();
    img.src = src;
    return img;
  });
  const ground: Color = [...(looks[0]?.ground ?? [1, 1, 1])];
  let painter = createPainter(gl);
  let textures: Array<WebGLTexture> = [];
  let title: WebGLTexture | undefined;
  let size = { width: 1, height: 1, density: 1 };
  let y = 0;
  let entrance = 0;
  let last = 0;
  let shown = -1;
  let frame = 0;
  let live = false;

  function wake() {
    if (live && frame === 0) {
      last = 0;
      frame = requestAnimationFrame(draw);
    }
  }
  const turn = createTurn(canvas, wake);

  function measure() {
    const { clientWidth: width, clientHeight: height } = canvas;
    const density = Math.min(
      devicePixelRatio,
      MAX_DENSITY,
      Math.sqrt(MAX_PIXELS / (width * height)),
    );
    size = { width, height, density };
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    drawTitle(letters, heading, size);
    title = painter.load(letters, title);
    wake();
  }

  function fill() {
    title = undefined;
    textures = pictures.map((img) => painter.load(img));
    measure();
  }

  // visitors who prefer less motion get each new value at once.
  const follow = (from: number, to: number, share: number) =>
    system.matches || Math.abs(to - from) < STILL
      ? to
      : mix(from, to, share);

  function tint(front: number, sec: number) {
    const goal = looks[front % looks.length]?.ground ?? ground;
    const share = 1 - Math.exp(-sec * TINT_SPEED);
    let moving = false;
    for (const i of [0, 1, 2] as const) {
      ground[i] = follow(ground[i], goal[i], share);
      moving ||= ground[i] !== goal[i];
    }
    const css = ground.map((el) => Math.round(el * 255)).join(" ");
    root.style.setProperty("--color-ground", `rgb(${css})`);
    return moving;
  }

  function drawTitleAt({ title: opacity }: Pose) {
    if (opacity > 0 && title !== undefined) {
      painter.title(title, { shift: y * 2, opacity });
    }
  }

  function drawPages(pose: Pose, at: number) {
    const view = viewOf(pose, size.width / size.height);
    const arrived = 1 - (1 - entrance) ** 4;
    const shared = {
      flatness: pose.flat,
      radius: RING_RADIUS,
      ratio: PAGE_RATIO,
      scale: mix(0.6, 1, arrived),
      opacity: arrived,
      focal: FOCAL,
      aspect: size.width / size.height,
      angles: [view.tilt, view.roll],
      place: [view.x, view.y, view.distance],
      ground,
    };
    const start = at - (1 - arrived) * 3;
    const pages = Array.from({ length: RING_PAGES }, (_, idx) => {
      const arc = arcOf(idx, start);
      const depth = Math.cos((arc / RING_RADIUS) * (1 - pose.flat));
      return { idx, arc, depth };
    })
      .filter(({ arc }) => pose.flat < 1 || Math.abs(arc) < STRIP_REACH)
      .sort((a, b) => a.depth - b.depth);
    painter.clear(ground);
    let named = false;
    for (const { idx, arc, depth } of pages) {
      if (depth >= 0 && !named) {
        named = true;
        drawTitleAt(pose);
      }
      const texture = textures[idx % textures.length];
      if (texture !== undefined) {
        painter.page(texture, { ...shared, arc });
      }
    }
  }

  function draw(now: number) {
    const sec = last === 0 ? 0 : (now - last) / 1000;
    const step = Math.min(MAX_FRAME_SEC, sec);
    last = now;
    const calm = system.matches;
    const goal = scrollY / size.height;
    y = follow(y, goal, 1 - Math.exp(-step * FOLLOW_SPEED));
    entrance = calm ? 1 : Math.min(1, entrance + step / ENTRANCE_SEC);
    const end = (root.scrollHeight - size.height) / size.height;
    const pose = poseAt(y, { end, steps, calm });
    const turning = turn.step(step, 1 - pose.flat);
    const raw = turn.at - (calm ? Math.floor(y) : y);
    const at = turn.dragged ? raw : restOnPages(raw, pose.flat);
    if (pose.step !== shown) {
      shown = pose.step;
      onstep(shown);
    }
    const front =
      ((Math.round(-at) % RING_PAGES) + RING_PAGES) % RING_PAGES;
    const tinting = tint(front, step);
    drawPages(pose, at);
    const moving = turning || tinting || y !== goal || entrance < 1;
    frame = moving ? requestAnimationFrame(draw) : 0;
  }

  function lose(e: Event) {
    e.preventDefault();
    cancelAnimationFrame(frame);
    frame = 0;
    live = false;
  }

  function restore() {
    painter = createPainter(gl);
    live = true;
    fill();
  }

  const soften = () => turn.setCalm(system.matches);
  const resize = new ResizeObserver(() => {
    if (live) {
      measure();
    }
  });
  const css = getComputedStyle(heading);
  void Promise.all([
    document.fonts.load(`${css.fontWeight} 1em ${css.fontFamily}`),
    ...pictures.map((img) => img.decode()),
  ]).then(() => {
    if (gl.isContextLost()) {
      return;
    }
    live = true;
    y = scrollY / canvas.clientHeight;
    fill();
    resize.observe(canvas);
    onready();
  }, onfail);
  soften();
  system.addEventListener("change", soften);
  addEventListener("scroll", wake, { passive: true });
  canvas.addEventListener("webglcontextlost", lose);
  canvas.addEventListener("webglcontextrestored", restore);

  return {
    nudge: (pages: number) => turn.nudge(pages),
    drift: (on: boolean) => turn.drift(on),
    destroy() {
      live = false;
      cancelAnimationFrame(frame);
      resize.disconnect();
      turn.destroy();
      system.removeEventListener("change", soften);
      removeEventListener("scroll", wake);
      canvas.removeEventListener("webglcontextlost", lose);
      canvas.removeEventListener("webglcontextrestored", restore);
      root.style.removeProperty("--color-ground");
    },
  };
}
