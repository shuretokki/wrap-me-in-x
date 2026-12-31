import { get } from "svelte/store";
import { calm } from "#lib/motion.ts";
import { dark } from "#product/theme.ts";
import { buildBlocks } from "./blocks";
import { createPainter } from "./painter";
import {
  arcOf,
  ease,
  mix,
  PAGE_RATIO,
  poseAt,
  shapeOf,
  viewOf,
} from "./pose";
import type { Pose } from "./pose";
import { createTurn } from "./turn";

const HEADLINE_GAP = 0.05;
const MAX_HEADLINE_GAP_PX = 40;
const MAX_DENSITY = 2;
const MAX_PIXELS = 3_200_000;
const MAX_FRAME_SEC = 0.05;
const ENTRANCE_SEC = 0.9;
const FOLLOW_SPEED = 9;
const SLOT_SPEED = 7;
const LEAN_SPEED = 5;
const WIPE_SEC = 0.9;
const PIXEL = 3;
const NOD_X = 0.16; // rad
const NOD_Y = 0.08; // rad
const LETTER_PITCH = 0.36; // rad
const LETTER_YAW = -0.16; // rad
const GROUND_PIXEL = 4;
const STILL = 0.0005;

type Color = readonly [number, number, number];

interface Look {
  name: string;
  src: string;
  ground: Color;
  /** Dark ink that reads well on this ground. */
  ink: Color;
}

interface Options {
  course: HTMLElement;
  heading: HTMLElement;
  /** Any headline beside a flat strip, which starts below it. */
  headline: HTMLElement;
  looks: readonly [Look, ...Array<Look>];
  /** Number of headlines beside a flat strip. */
  steps: number;
  onready: () => void;
  /** Called when a picture or our font cannot load. */
  onfail: () => void;
  onstep: (step: number) => void;
  /** Called with a name when another page comes to our front. */
  onfront: (name: string) => void;
}

const css = (color: Color) =>
  `rgb(${color.map((el) => Math.round(el * 255)).join(" ")})`;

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
  const {
    course,
    heading,
    headline,
    looks,
    steps,
    onready,
    onfail,
    onstep,
    onfront,
  } = options;
  const context = canvas.getContext("webgl2", { alpha: false });
  if (context === null) {
    return undefined;
  }
  const gl = context;
  const first = createPainter(gl);
  if (first === undefined) {
    return undefined;
  }
  let painter = first;
  const root = document.documentElement;
  let night = 0;
  const pictures = looks.map(({ src }) => {
    const img = new Image();
    img.src = src;
    return img;
  });
  let tone = looks[0];
  let before = tone;
  let wipe = 1;
  let time = 0; // sec
  let still = get(calm);
  let textures: Array<WebGLTexture> = [];
  let size = { width: 1, height: 1, density: 1, top: 0 };
  let y = 0;
  /** Page that a flat strip shows, or moves to. */
  let slot = 0;
  let center = 0;
  let look = { x: 0, y: 0 };
  const goalLook = { x: 0, y: 0 };
  let entrance = 0;
  let last = 0;
  let shown = -1;
  let frame = 0;
  let live = false;
  let gone = false;
  let loaded = false;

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
    const gap = Math.min(MAX_HEADLINE_GAP_PX, height * HEADLINE_GAP);
    const top = headline.getBoundingClientRect().bottom + gap;
    size = { width, height, density, top };
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    const { points, middle } = buildBlocks(heading, size);
    painter.shape(points);
    center = middle;
    wake();
  }

  function fill() {
    textures = pictures.map((img) => painter.load(img));
    measure();
  }

  // visitors who prefer less motion get each new value at once.
  const follow = (from: number, to: number, share: number) =>
    still || Math.abs(to - from) < STILL ? to : mix(from, to, share);

  // another page at our front wipes its ground over an earlier one.
  function tint(front: number, sec: number) {
    const next = looks[front % looks.length];
    // a second wipe waits, or a half drawn one would jump to its end.
    if (next !== undefined && next !== tone && wipe === 1) {
      before = tone;
      tone = next;
      wipe = 0;
      onfront(next.name);
      root.style.setProperty("--color-ground", css(next.ground));
      root.style.setProperty("--color-deep", css(next.ink));
    }
    wipe = still ? 1 : Math.min(1, wipe + sec / WIPE_SEC);
    return wipe < 1 || (next !== undefined && next !== tone);
  }

  function point(e: PointerEvent) {
    goalLook.x = e.clientX / innerWidth - 0.5;
    goalLook.y = e.clientY / innerHeight - 0.5;
    // a flat strip never turns towards a mouse.
    if (shown < 0) {
      wake();
    }
  }

  function drawPages(pose: Pose, at: number) {
    const view = viewOf(pose, { ...size, name: center });
    const shared = {
      night,
      focal: view.focal,
      aspect: size.width / size.height,
      place: [view.x, view.y, view.distance],
      // a mouse turns letters and pages as one object.
      nod: [look.x * NOD_X * (1 - pose.flat), look.y * NOD_Y],
      ground: tone.ground,
      ink: tone.ink,
      pixel: PIXEL * size.density,
    };
    painter.ground({
      ground: tone.ground,
      before: before.ground,
      night,
      size: [canvas.width, canvas.height],
      pixel: GROUND_PIXEL * size.density,
      time,
      wipe: ease(wipe),
    });
    if (pose.title > 0) {
      painter.blocks({
        ...shared,
        place: [0, 0, view.distance],
        middle: center,
        unit: view.unit,
        height: view.name,
        shift: y * 2,
        shown: pose.title,
        angles: [LETTER_PITCH, LETTER_YAW, view.roll],
      });
    }
    // pages beyond both edges of a screen cost time and show nothing.
    const reach = size.width / size.height + 1;
    for (let idx = 0; idx < view.pages; idx++) {
      const arc = arcOf(idx, at, view.pages);
      const texture = textures[idx % textures.length];
      const seen = pose.flat < 1 || Math.abs(arc) < reach;
      if (texture !== undefined && seen) {
        painter.page(texture, {
          ...shared,
          arc,
          flatness: pose.flat,
          bend: view.bend,
          ratio: PAGE_RATIO,
          angles: [view.tilt, view.roll],
          shown: entrance,
        });
      }
    }
  }

  // letters and pages lean towards a mouse together.
  function lean(sec: number) {
    const share = 1 - Math.exp(-sec * LEAN_SPEED);
    look = {
      x: follow(look.x, goalLook.x, share),
      y: follow(look.y, goalLook.y, share),
    };
    const there = look.x === goalLook.x && look.y === goalLook.y;
    return shown < 0 && !there;
  }

  // a strip always comes to rest with one whole page in its middle.
  function settle(raw: number, { flat }: Pose, sec: number) {
    const page = Math.round(raw);
    if (flat === 0) {
      slot = raw;
      return false;
    }
    slot = follow(slot, page, 1 - Math.exp(-sec * SLOT_SPEED));
    return slot !== page;
  }

  function draw(now: number) {
    const sec = last === 0 ? 0 : (now - last) / 1000;
    const step = Math.min(MAX_FRAME_SEC, sec);
    last = now;
    const end = (course.offsetHeight - size.height) / size.height;
    const goal = Math.min(scrollY / size.height, end);
    y = follow(y, goal, 1 - Math.exp(-step * FOLLOW_SPEED));
    if (still) {
      entrance = 1;
    } else {
      time += step;
      entrance = Math.min(1, entrance + step / ENTRANCE_SEC);
    }
    const pose = poseAt(y, { end, steps, calm: still });
    turn.lock(pose.flat > 0.5);
    const turning = turn.step(step, 1 - pose.flat);
    const raw = turn.at - (still ? Math.floor(y) : y);
    const settling = settle(raw, pose, step);
    const at = mix(raw, slot, pose.flat);
    if (pose.step !== shown) {
      shown = pose.step;
      onstep(shown);
    }
    const { pages } = shapeOf(size, pose.late);
    const front = ((Math.round(-at) % pages) + pages) % pages;
    const tinting = tint(front, step);
    const leaning = lean(step);
    drawPages(pose, at);
    const moving =
      [turning, tinting, settling, leaning].includes(true) ||
      y !== goal ||
      entrance < 1;
    frame = moving ? requestAnimationFrame(draw) : 0;
  }

  function lose(e: Event) {
    e.preventDefault();
    cancelAnimationFrame(frame);
    frame = 0;
    live = false;
  }

  function restore() {
    const next = createPainter(gl);
    if (next === undefined) {
      onfail();
      return;
    }
    painter = next;
    start();
  }

  // pictures and a graphics context can arrive in either order.
  function start() {
    if (gone || !loaded || gl.isContextLost()) {
      return;
    }
    live = true;
    fill();
    resize.observe(canvas);
    onready();
  }

  const resize = new ResizeObserver(() => {
    if (live) {
      measure();
    }
  });
  void Promise.all([
    // a headline's own font decides where our strip starts.
    document.fonts.ready,
    ...pictures.map((img) => img.decode()),
  ]).then(() => {
    loaded = true;
    y = scrollY / canvas.clientHeight;
    start();
  }, onfail);
  const unwatch = calm.subscribe((paused) => {
    still = paused;
    turn.setCalm(paused);
  });
  addEventListener("scroll", wake, { passive: true });
  addEventListener("pointermove", point, { passive: true });
  const unwatchTheme = dark.subscribe((on) => {
    night = Number(on);
    wake();
  });
  canvas.addEventListener("webglcontextlost", lose);
  canvas.addEventListener("webglcontextrestored", restore);

  return {
    nudge: (pages: number) => turn.nudge(pages),
    drift: (on: boolean) => turn.drift(on),
    destroy() {
      gone = true;
      live = false;
      cancelAnimationFrame(frame);
      resize.disconnect();
      turn.destroy();
      unwatch();
      removeEventListener("scroll", wake);
      removeEventListener("pointermove", point);
      unwatchTheme();
      canvas.removeEventListener("webglcontextlost", lose);
      canvas.removeEventListener("webglcontextrestored", restore);
      root.style.removeProperty("--color-ground");
      root.style.removeProperty("--color-deep");
    },
  };
}
