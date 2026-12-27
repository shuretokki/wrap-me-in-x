/** Steps across one page, enough for a smooth bend. */
const BEND_STEPS = 24;
export const PAGE_VERTICES = (BEND_STEPS + 1) * 2;

const grain = `
uniform float pixel;

// an 8 by 8 pattern, as our pictures use.
float grain(vec2 k) {
  float v = 0., s = 1.;
  for (int i = 0; i < 3; i++) {
    vec2 q = mod(floor(k), 2.);
    s *= .25;
    v += (q.x + q.y == 1. ? (q.x > .5 ? 2. : 3.) : q.x) * s;
    k /= 2.;
  }
  return v + .008;
}
`;

/** Picks one of two colours by a visitor's scheme. */
const scheme = `
uniform float night;

vec3 pick(vec3 day, vec3 dark) {
  return mix(day, dark, night);
}
`;

const project = `
uniform float focal, aspect;
uniform vec2 nod;
uniform vec3 place;

mat2 turn(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, s, -s, c);
}

// letters and pages share one camera, so each can cover its other.
vec4 project(vec3 q, float shift) {
  q.xz = turn(nod.x) * q.xz;
  q.yz = turn(nod.y) * q.yz;
  float w = place.z - q.z;
  // our nearest and farthest distances are .5 and 60.
  float deep = (60.5 * w - 60.) / 59.5;
  return vec4((q.x + place.x) * focal / aspect,
    (q.y + place.y) * focal + shift * w, deep, w);
}
`;

/** Bends a page round our letters, then turns and places it. */
export const pageVertex = `#version 300 es
uniform float arc, flatness, ratio, bend;
uniform vec2 angles;
out vec2 uv;
out float facing;
${project}
void main() {
  vec2 p = vec2(float(gl_VertexID >> 1) / ${BEND_STEPS}., gl_VertexID & 1);
  uv = vec2(p.x, 1. - p.y);
  p -= .5;
  // a growing radius unrolls our ring and keeps each page's length.
  float r = bend / max(1. - flatness, .0005);
  float a = (arc + p.x * ratio) / r;
  vec3 q = vec3(r * sin(a), p.y, bend - r + r * cos(a));
  q.yz = turn(angles.x) * q.yz;
  q.xy = turn(angles.y) * q.xy;
  facing = cos(a);
  gl_Position = project(q, 0.);
}`;

/** Prints a page in one ink, and in full once it turns to our front. */
export const pageFragment = `#version 300 es
precision highp float;
uniform sampler2D picture;
uniform vec3 ground, ink;
uniform float flatness, shown;
in vec2 uv;
in float facing;
out vec4 color;
${grain}${scheme}
const vec2 NOTCHES = vec2(56., 72.);

void main() {
  vec2 cell = floor(gl_FragCoord.xy / pixel);
  float dot8 = grain(cell);
  vec2 edge = min(uv, 1. - uv) * NOTCHES;
  bool cut = min(edge.x, edge.y) < 1. && max(edge.x, edge.y) < 2.;

  bool back = facing < 0.;
  vec2 off = (cell + .5) * pixel - gl_FragCoord.xy;
  vec2 mid = uv + dFdx(uv) * off.x + dFdy(uv) * off.y;
  vec2 at = back ? vec2(1. - uv.x, uv.y) : uv;
  vec2 rough = back ? vec2(1. - mid.x, mid.y) : mid;
  vec3 full = texture(picture, at, -.5).rgb;
  float level = dot(texture(picture, rough).rgb, vec3(.3, .59, .11));
  // a pixel that leaves earlier spoils how its neighbours read a picture.
  if (cut || shown < dot8) discard;
  float haze = clamp(-facing, 0., 1.) * .5;
  vec3 day = mix(ground, vec3(1.), back ? .3 : .75);
  vec3 print = clamp(level * .9 + haze, 0., 1.) > dot8
    ? pick(day, ground * (back ? .5 : .8)) : pick(ink, ink * .35);
  float front = smoothstep(-.05, .62, facing) + flatness;
  color = vec4(front > dot8 ? full : print, 1.);
}`;

/** Covers a whole screen. */
export const screenVertex = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID >> 1, gl_VertexID & 1);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;

/** Drifts slowly, and wipes from one ground to another. */
export const groundFragment = `#version 300 es
precision highp float;
uniform vec3 ground, before;
uniform vec2 size;
uniform float time, wipe;
out vec4 color;
${grain}${scheme}
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
    mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}

void main() {
  vec2 cell = floor(gl_FragCoord.xy / pixel);
  float dot8 = grain(cell);
  vec2 p = (cell + .5) * pixel / size.y;
  vec2 bend = vec2(noise(p * 1.7 + time * .1), noise(p * 1.7 - time * .08));
  float cloud = noise(p * 2.1 + bend * 1.6 + time * .05);
  float level = smoothstep(.38, .95, cloud) * .8;
  float far = distance(p, vec2(size.x / size.y * .5, .25));
  float reach = wipe * (size.x / size.y + 1.2);
  vec3 tone = far < reach - dot8 * .35 ? ground : before;
  color = vec4(level > dot8
    ? pick(mix(tone, vec3(1.), .42), tone * .3)
    : pick(tone, vec3(0.)), 1.);
}`;

/** Stands solid letters inside our ring. */
export const blockVertex = `#version 300 es
layout(location = 0) in vec4 corner;
uniform vec3 angles;
uniform float middle, shift, unit, height;
flat out int side;
${project}
void main() {
  side = int(corner.w);
  vec3 q = vec3(corner.x, corner.y - middle, corner.z) * unit;
  q.xz = turn(angles.y) * q.xz;
  q.yz = turn(angles.x) * q.yz;
  q.xy = turn(angles.z) * q.xy;
  q.y += height;
  gl_Position = project(q, shift);
}`;

/** Lights each side of a letter with square dots. */
export const blockFragment = `#version 300 es
precision highp float;
uniform vec3 ground, ink;
uniform float shown;
flat in int side;
out vec4 color;
${grain}${scheme}
void main() {
  float dot8 = grain(floor(gl_FragCoord.xy / pixel));
  if (shown < dot8) discard;
  float light = side == 1 ? .95 : side == 2 ? .12 : side == 3 ? .6
    : side == 4 ? .42 : 0.;
  vec3 lit = pick(mix(ground, vec3(1.), .72), ground * .85);
  vec3 shade = pick(ink, ground * .28);
  vec3 face = pick(vec3(.09, .094, .122), vec3(1.));
  color = vec4(side == 0 ? face
    : light > dot8 ? lit : shade, 1.);
}`;
