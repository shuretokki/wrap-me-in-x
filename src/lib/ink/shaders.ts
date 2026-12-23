export const inkFragment = `#version 300 es
precision highp float;
uniform sampler2D uArt;
uniform vec2 uSize, uCrop, uShift, uSpot, uMouse, uGrid;
uniform vec3 uInk, uPaper, uRange;
uniform float uPitch, uHover, uWipe, uDark, uTime, uShimmer;
out vec4 color;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
             mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}

vec2 place(vec2 p) { return (clamp(p / uSize, 0., 1.) - .5) * uCrop + uShift + .5; }

vec3 art(vec2 p) { return texture(uArt, place(p)).rgb; }

float luma(vec2 p) { return dot(art(p), vec3(.3, .59, .11)); }

float level(vec2 p) {
  float r = uPitch * 1.5, l = luma(p);
  float far = (luma(p + vec2(r, 0.)) + luma(p - vec2(r, 0.))
             + luma(p + vec2(0., r)) + luma(p - vec2(0., r))) * .25;
  float val = clamp((l + (l - far) * .6 - uRange.x) / (uRange.y - uRange.x), 0., 1.);
  return pow(val, uRange.z * mix(1., 1.35, uDark));
}

float bayer(vec2 p) {
  float v = 0., s = 1.;
  for (int i = 0; i < 3; i++) {
    vec2 q = mod(floor(p), 2.);
    s *= .25;
    v += (q.x + q.y == 1. ? (q.x > .5 ? 2. : 3.) : (q.x > .5 ? 1. : 0.)) * s;
    p /= 2.;
  }
  return v + .008;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 k = floor((p - uGrid) / uPitch), mid = (k + .5) * uPitch + uGrid;
  float grain = bayer(k);
  if (length(mid - uSpot) >= uWipe - grain * 90.) {
    color = vec4(art(p), 1.);
    return;
  }
  float add = (noise(place(mid) * vec2(9., 6.) + vec2(uTime * .35, uTime * .2)) - .5) * .3 * uShimmer;
  if (uHover > .001) {
    float e = uPitch * 3.;
    vec2 slope = vec2(level(mid + vec2(e, 0.)) - level(mid - vec2(e, 0.)),
                      level(mid + vec2(0., e)) - level(mid - vec2(0., e)));
    vec2 way = (uMouse - mid) / uSize.x;
    float far = length(way);
    add += uHover * (dot(slope, -way) * 1.6 + .42 * exp(-far * far * 7.) - .2);
  }
  bool lit = clamp(level(mid) + add, 0., 1.) > grain;
  color = vec4(lit == (uDark > .5) ? uInk : uPaper, 1.);
}`;
