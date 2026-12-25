const DOTS_PER_UNIT = 2;
const DEPTH_UNITS = 5;
const INKED = 127;

type Point = readonly [number, number, number];

/** Corners of a block's side, where 1 is its right, top or front end. */
interface Side {
  /** Neighbour that would hide this side. */
  col: number;
  row: number;
  corners: readonly [Point, Point, Point, Point];
}

// our shader lights these sides by their position in this list.
const sides: ReadonlyArray<Side> = [
  {
    col: 0,
    row: 0,
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
  },
  {
    col: 0,
    row: -1,
    corners: [
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
      [0, 1, 0],
    ],
  },
  {
    col: 0,
    row: 1,
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 0, 0],
      [0, 0, 0],
    ],
  },
  {
    col: -1,
    row: 0,
    corners: [
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
      [0, 0, 0],
    ],
  },
  {
    col: 1,
    row: 0,
    corners: [
      [1, 0, 1],
      [1, 1, 1],
      [1, 1, 0],
      [1, 0, 0],
    ],
  },
];

function readDots(svg: SVGSVGElement) {
  const { x, y, width, height } = svg.viewBox.baseVal;
  const cols = width * DOTS_PER_UNIT;
  const rows = height * DOTS_PER_UNIT;
  const canvas = document.createElement("canvas");
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext("2d");
  if (ctx === null) {
    return { cols, dots: [], has: () => false };
  }
  ctx.scale(DOTS_PER_UNIT, DOTS_PER_UNIT);
  ctx.translate(-x, -y);
  const shapes = Array.from(
    svg.querySelectorAll("path"),
    (path) => new Path2D(path.getAttribute("d") ?? ""),
  );
  for (const shape of shapes) {
    ctx.fill(shape);
  }
  const { data } = ctx.getImageData(0, 0, cols, rows);
  const has = (col: number, row: number) =>
    col >= 0 &&
    col < cols &&
    (data[(row * cols + col) * 4 + 3] ?? 0) > INKED;
  const dots = Array.from({ length: cols * rows }, (_, i) => ({
    col: i % cols,
    row: Math.floor(i / cols),
  })).filter(({ col, row }) => has(col, row));
  return { cols, dots, has };
}

/**
 * Turn each square dot of our wordmark into a solid block.
 *
 * @param heading - Element with drawings of our wordmark.
 * @param size - Shape of a screen in CSS pixels.
 * @returns Triangles, each corner with x, y and z in CSS pixels from a
 * screen's middle and a side number, and a height of their own middle.
 */
export function buildBlocks(
  heading: HTMLElement,
  size: { width: number; height: number },
) {
  const out: Array<number> = [];
  const boxes = Array.from(heading.querySelectorAll("svg"), (svg) => ({
    box: svg.getBoundingClientRect(),
    ...readDots(svg),
  }));
  for (const { box, cols, dots, has } of boxes) {
    const wide = box.width / cols;
    const deep = DEPTH_UNITS * DOTS_PER_UNIT * wide;
    const left = box.left - size.width / 2;
    const top = size.height / 2 - box.top - scrollY;
    const open = dots.flatMap(({ col, row }) =>
      sides.flatMap((side, i) =>
        i > 0 && has(col + side.col, row + side.row)
          ? []
          : [{ col, row, i, corners: side.corners }],
      ),
    );
    for (const { col, row, i, corners } of open) {
      const [a, b, c, d] = corners;
      for (const [x, y, z] of [a, b, c, a, c, d]) {
        out.push(
          left + (col + x) * wide,
          top - (row + 1 - y) * wide,
          (z - 0.5) * deep,
          i,
        );
      }
    }
  }
  const tops = boxes.map(({ box }) => box.top);
  const ends = boxes.map(({ box }) => box.bottom);
  const middle = (Math.min(...tops) + Math.max(...ends)) / 2 + scrollY;
  return {
    points: new Float32Array(out),
    middle: size.height / 2 - middle,
  };
}
