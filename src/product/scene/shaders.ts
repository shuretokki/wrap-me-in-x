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

/** Bends a page round our ring, then turns and places that ring. */
export const pageVertex = `#version 300 es
uniform float arc, flatness, radius, ratio, scale, focal, aspect;
uniform vec2 angles;
uniform vec3 place;
out vec2 uv;
out float facing;

mat2 turn(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, s, -s, c);
}

void main() {
  vec2 p = vec2(float(gl_VertexID >> 1) / ${BEND_STEPS}., gl_VertexID & 1);
  uv = vec2(p.x, 1. - p.y);
  p = (p - .5) * scale;
  // a growing radius unrolls our ring and keeps each page's length.
  float r = radius / max(1. - flatness, .0005);
  float a = (arc + p.x * ratio) / r;
  vec3 q = vec3(r * sin(a), p.y, radius - r + r * cos(a));
  q.yz = turn(angles.x) * q.yz;
  q.xy = turn(angles.y) * q.xy;
  facing = cos(a);
  gl_Position = vec4((q.x + place.x) * focal / aspect,
    (q.y + place.y) * focal, 0., place.z - q.z);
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
${grain}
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
  float haze = clamp(-facing, 0., 1.) * .35;
  vec3 print = clamp(level * .9 + haze, 0., 1.) > dot8
    ? mix(ground, vec3(1.), back ? .3 : .75) : ink;
  float front = smoothstep(-.05, .62, facing) + flatness;
  color = vec4(front > dot8 ? full : print, 1.);
}`;

/** Covers a whole screen. */
export const screenVertex = `#version 300 es
uniform float shift;
out vec2 uv;
void main() {
  vec2 p = vec2(gl_VertexID >> 1, gl_VertexID & 1);
  uv = vec2(p.x, 1. - p.y);
  gl_Position = vec4(p * 2. - 1. + vec2(0., shift), 0., 1.);
}`;

/** Drifts slowly, and wipes from one ground to another. */
export const groundFragment = `#version 300 es
precision highp float;
uniform vec3 ground, before;
uniform vec2 size;
uniform float time, wipe;
out vec4 color;
${grain}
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
  color = vec4(level > dot8 ? mix(tone, vec3(1.), .42) : tone, 1.);
}`;

export const titleFragment = `#version 300 es
precision highp float;
uniform sampler2D picture;
uniform float shown;
in vec2 uv;
out vec4 color;
${grain}
void main() {
  color = texture(picture, uv);
  if (shown < grain(floor(gl_FragCoord.xy / pixel))) discard;
}`;
