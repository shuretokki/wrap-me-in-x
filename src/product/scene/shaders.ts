/** Steps across one page, enough for a smooth bend. */
const BEND_STEPS = 24;
export const PAGE_VERTICES = (BEND_STEPS + 1) * 2;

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

/** Draws a page with round corners. Its back fades into our ground. */
export const pageFragment = `#version 300 es
precision highp float;
uniform sampler2D picture;
uniform vec3 ground;
uniform float flatness, opacity;
in vec2 uv;
in float facing;
out vec4 color;

const vec2 CORNER = vec2(.028, .0218);

void main() {
  bool back = facing < 0.;
  vec2 at = back ? vec2(1. - uv.x, uv.y) : uv;
  vec2 d = max(abs(at - .5) - (.5 - CORNER), 0.) / CORNER;
  float edge = length(d);
  float soft = max(fwidth(edge), .001);
  vec3 ink = texture(picture, at, -.4).rgb;
  float away = clamp(.5 - .5 * facing, 0., 1.) * (1. - flatness);
  ink = mix(ink, ground, away * .72);
  if (!back) {
    float light = .72 + .28 * smoothstep(-.1, .9, facing);
    ink *= mix(light, 1., flatness);
  }
  color = vec4(ink, (1. - smoothstep(1. - soft, 1., edge)) * opacity);
}`;

export const titleVertex = `#version 300 es
uniform float shift;
out vec2 uv;
void main() {
  vec2 p = vec2(gl_VertexID >> 1, gl_VertexID & 1);
  uv = vec2(p.x, 1. - p.y);
  gl_Position = vec4(p * 2. - 1. + vec2(0., shift), 0., 1.);
}`;

export const titleFragment = `#version 300 es
precision highp float;
uniform sampler2D picture;
uniform float opacity;
in vec2 uv;
out vec4 color;
void main() {
  color = vec4(0., 0., 0., texture(picture, uv).a * opacity);
}`;
