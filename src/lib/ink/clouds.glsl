#version 300 es
// Volumetric Clouds | Shader Skills, MIT | Copyright (c) 2026 gokayfem
// https://github.com/gokayfem/shader-skills/tree/main/skills/shader-art-coding/showcases/examples/example-volumetric-clouds
precision highp float;
precision highp int;
uniform vec3 iResolution, uInk, uPaper;
uniform float iTime, uDay;
out vec4 st_FragColor;
// Cumulus at golden hour. Trace a finite slab with footprint-filtered density,
// a short march toward the sun and Beer-Powder lighting above layered ridges.
// @render time=4.0
// @variant QUALITY=1
// @variant QUALITY=3
// @variant DEBUG_MODE=4
// @variant DEBUG_MODE=5
// @variant DEBUG_MODE=6
#define QUALITY 1      // 1 interactive | 2 balanced | 3 still
#define DEBUG_MODE 0   // 0 final | 4 march cost | 5 opacity / density | 6 direct / ambient

// Library code below is bundled from shader-skills (MIT): https://github.com/gokayfem/shader-skills
const float PI = 3.14159265358979;
uint pcgHash(uint v) {
    uint state = v * 747796405u + 2891336453u;
    uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
    return (word >> 22u) ^ word;
}
uvec3 pcg3d(uvec3 v) {
    v = v * 1664525u + 1013904223u;
    v.x += v.y * v.z;
    v.y += v.z * v.x;
    v.z += v.x * v.y;
    v ^= v >> 16u;
    v.x += v.y * v.z;
    v.y += v.z * v.x;
    v.z += v.x * v.y;
    return v;
}
float uintToUnit(uint h) { return float(h >> 8u) * (1.0 / 16777216.0); }
vec3 uintToUnit(uvec3 h) { return vec3(h >> 8u) * (1.0 / 16777216.0); }
float hash12(vec2 p) {
    uvec2 q = uvec2(ivec2(floor(p)));
    return uintToUnit(pcgHash(q.x + pcgHash(q.y)));
}
vec2 latticeGradient(vec2 cell) {
    float a = 2.0 * PI * hash12(cell);
    return vec2(cos(a), sin(a));
}
vec2 quinticFade(vec2 f) { return f * f * f * (f * (f * 6.0 - 15.0) + 10.0); }
vec3 quinticFade(vec3 f) { return f * f * f * (f * (f * 6.0 - 15.0) + 10.0); }
float gradientNoise(vec2 p) {
    vec2 cell = floor(p), f = fract(p), u = quinticFade(f);
    float a = dot(latticeGradient(cell), f);
    float b = dot(latticeGradient(cell + vec2(1,0)), f - vec2(1,0));
    float c = dot(latticeGradient(cell + vec2(0,1)), f - vec2(0,1));
    float d = dot(latticeGradient(cell + 1.0), f - 1.0);
    return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
}
float latticeGradDot(vec3 cell, vec3 corner, vec3 f) {
    vec3 g = uintToUnit(pcg3d(uvec3(ivec3(cell + corner)))) * 2.0 - 1.0;
    return dot(g, f - corner);
}
float gradientNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p), u = quinticFade(f);
    float a = latticeGradDot(i, vec3(0,0,0), f);
    float b = latticeGradDot(i, vec3(1,0,0), f);
    float c = latticeGradDot(i, vec3(0,1,0), f);
    float d = latticeGradDot(i, vec3(1,1,0), f);
    float e = latticeGradDot(i, vec3(0,0,1), f);
    float g = latticeGradDot(i, vec3(1,0,1), f);
    float h = latticeGradDot(i, vec3(0,1,1), f);
    float j = latticeGradDot(i, vec3(1,1,1), f);
    return mix(mix(mix(a,b,u.x),mix(c,d,u.x),u.y),mix(mix(e,g,u.x),mix(h,j,u.x),u.y),u.z);
}
float fbmLod(vec2 p, int count, float width) {
    float sum = 0.0, amplitude = 1.0;
    const mat2 rotation = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < count && width < 0.5; i++) {
        sum += amplitude * (1.0 - smoothstep(0.25, 0.5, width)) * gradientNoise(p);
        p = 2.01 * (rotation * p) + vec2(17.13, -3.71);
        amplitude *= 0.5;
        width *= 2.01;
    }
    return 1.4 * sum / (2.0 * (1.0 - exp2(-float(count))));
}
float fbmVolumeLod(vec3 p, int count, float width) {
    const mat3 rotation = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
    float sum = 0.0, amplitude = 1.0;
    for (int i = 0; i < count && width < 0.5; i++) {
        sum += amplitude * (1.0 - smoothstep(0.25, 0.5, width)) * gradientNoise(p);
        p = 2.02 * (rotation * p) + vec3(17.13, -3.71, 5.29);
        amplitude *= 0.5;
        width *= 2.02;
    }
    return sum / (2.0 * (1.0 - exp2(-float(count))));
}
float ridgedFbm(vec2 p, int octaves) {
    const mat2 rotation = mat2(0.8, 0.6, -0.6, 0.8);
    float sum = 0.0, amp = 0.5, weight = 1.0, norm = 0.0;
    for (int i = 0; i < octaves; i++) {
        float n = 1.0 - abs(gradientNoise(p) * 1.4);
        n *= n;
        sum += weight * amp * n;
        norm += amp;
        weight = clamp(n * 2.0, 0.0, 1.0);
        amp *= 0.5;
        p = 2.01 * (rotation * p) + vec2(17.13, -3.71);
    }
    return sum / max(norm, 1e-8);
}
mat3 cameraMatrix(vec3 ro, vec3 ta, float roll) {
    vec3 w = normalize(ta - ro);
    vec3 up = vec3(sin(roll), cos(roll), 0.0);
    vec3 u = normalize(cross(w, up));
    vec3 v = cross(u, w);
    return mat3(u, v, w);
}
float phaseHG(float mu, float g) {
    float g2 = g * g;
    return (1.0 - g2) / (4.0 * PI * pow(max(1.0 + g2 - 2.0 * g * mu, 1e-6), 1.5));
}
float phaseDualHG(float mu, float gF, float gB, float w) {
    return mix(phaseHG(mu, gB), phaseHG(mu, gF), w);
}
float beerPowder(float d) { return 2.0 * exp(-d) * (1.0 - exp(-2.0 * d)); }

// Exact sRGB encode (OETF): linear -> display [0,1]. Apply exactly once, after tonemapping. pow(c, 1/2.2) is visibly wrong near black (0.001 encodes to 0.013 here vs 0.043 with 2.2).
vec3 linearToSrgb(vec3 c) {
    c = max(c, 0.0);
    return mix(12.92 * c, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
vec3 tonemapAgX(vec3 c) {
    const mat3 inset = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051,
                            0.0784335999999999, 0.878468636469772, 0.0784336,
                            0.0792237451477643, 0.0791661274605434, 0.879142973793104);
    const mat3 outset = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438,
                             -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
                             -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
    const float minEv = -12.47393;
    const float maxEv = 4.026069;
    c = inset * max(c, 0.0);
    c = clamp((log2(max(c, 1e-10)) - minEv) / (maxEv - minEv), 0.0, 1.0);
    vec3 x2 = c * c, x4 = x2 * x2;
    c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
    c = outset * c;
    return pow(max(c, 0.0), vec3(2.2));
}
vec3 sunDisk(vec3 rd, vec3 sunDir, float angularRadius, float pixelAngle) {
    float ang = acos(clamp(dot(rd,sunDir),-1.0,1.0));
    float edge = 1.0-smoothstep(angularRadius-pixelAngle,angularRadius+pixelAngle,ang);
    float r = clamp(ang/angularRadius,0.0,1.0);
    float muLimb = sqrt(max(1.0-r*r,0.0));
    vec3 limb = pow(vec3(muLimb),vec3(0.397,0.503,0.652));
    return edge*limb;
}

const vec3 SUN_DIR = normalize(vec3(0.305, 0.102, -1.0));
#define SUN_COLOR mix(vec3(1.7, 0.49, 0.11), vec3(1.05, 0.98, 0.9), uDay)
const float CLOUD_BOTTOM = 1.09;
const float CLOUD_TOP = 4.4;
const float DENSITY = 22.0;
const float WIND = 0.044;
const int STEPS = 72;
const int LIGHT_STEPS = 3;
const int OCTAVES = 4;

// A convergence line feeds a deep cell in the west and shallow scud to the east.
float cloudDensity(vec3 p, int octaves, float footprint) {
    float h = (p.y - CLOUD_BOTTOM) / (CLOUD_TOP - CLOUD_BOTTOM);
    if (h <= 0.0 || h >= 1.0) return 0.0;
    float wind = iTime * WIND;
    vec3 q = p + vec3(wind + 0.46*h, -0.32*wind, 0.13*wind);
    float x = q.x + 1.8;
    float tower = exp(-0.34*x*x - 0.32*(p.z+8.0)*(p.z+8.0));
    float cap = 0.19 + 0.61*tower + 0.08*smoothstep(2.6,4.6,q.x);
    float field = min((h-0.052)*2.5, cap-h);
    field -= 0.14*abs(p.z+8.5) + 0.51*exp(-2.9*(q.x-3.06)*(q.x-3.06));
    float n = fbmVolumeLod(q*0.91, octaves, footprint*0.91);
    field += 0.94*n;
    if(field < -0.24) return 0.0;
    // Fold the fine spectrum to leave rounded lobes between turbulent seams.
    vec3 r = q*2.6 + vec3(n, 0.6*n-0.7*wind, -n);
    // Fade unresolved folds toward their mean, including on long light steps.
    float band = footprint*2.6;
    float erosion = mix(abs(gradientNoise(r)),0.19,smoothstep(0.24,0.54,band));
    erosion += 0.51*mix(abs(gradientNoise(2.13*r+4.8)),0.19,smoothstep(0.24,0.54,band*2.13));
    erosion += 0.30*mix(abs(gradientNoise(4.31*r-1.7)),0.19,smoothstep(0.24,0.54,band*4.31));
    erosion += 0.16*mix(abs(gradientNoise(8.76*r+8.9)),0.19,smoothstep(0.24,0.54,band*8.76));
    field += (min(erosion,1.12)-0.41)*0.23;
    return DENSITY*smoothstep(-0.062,0.13,field)*smoothstep(0.0,0.05,h)*(1.0-smoothstep(0.88,1.0,h));
}

// Alpine ridges. The valley opens toward the setting sun.
float mountain(vec2 p) {
    float west = abs(p.x+0.21*p.y);
    return -3.42 - 2.7*smoothstep(-16.0,-8.0,p.y) + 0.052*(-p.y) + 1.25*smoothstep(0.0,8.0,west)
         + 3.4*(ridgedFbm(p*0.15+2.1,7)-0.42) + 3.3*fbmLod(p*0.09,5,0.002);
}
vec3 horizon(vec3 rd, float pixelAngle) {
    float y = max(rd.y, 0.0);
    float mu = max(dot(rd, SUN_DIR), 0.0);
    vec3 sky = mix(mix(vec3(0.012,0.064,0.157),vec3(1.12,0.29,0.084),exp(-10.0*y)),
                   mix(vec3(0.01,0.13,0.72),vec3(0.2,0.5,1.0),exp(-7.0*y)), uDay);
    sky += SUN_COLOR*(0.12*pow(mu,14.0)+1.8*pow(mu,172.0)+5.0*pow(mu,1700.0));
    // Wind-stretched ice filaments on a distant, optically thin sheet.
    if (y > 0.1) {
        vec2 ice = rd.xz/y + vec2(iTime*WIND*0.24,0.0);
        ice.y += 0.32*fbmLod(ice*2.1,5,2.1*pixelAngle/y/y);
        ice.y += 0.09*fbmLod(ice*8.0,4,8.0*pixelAngle/y/y);
        float veil = fbmLod(ice*vec2(2.4,8.1),6,8.1*pixelAngle/y/y);
        sky += vec3(0.12,0.069,0.047)*smoothstep(0.1,0.36,y)*smoothstep(0.04,0.45,veil)*0.48;
    }
    sky += SUN_COLOR*55.0*sunDisk(rd,SUN_DIR,0.013,pixelAngle);
    if(rd.y < 0.15) {
        for(float t = 7.0; t < 58.0; t += 0.16) {
            vec3 p = rd*t;
            if(p.y >= mountain(p.xz)) continue;
            float lo=t-0.16, hi=t;
            for(int k=0;k<6;k++) {
                float m=0.5*(lo+hi);
                if(m*rd.y>mountain(rd.xz*m)) lo=m;
                else hi=m;
            }
            p=rd*hi;
            vec2 e=vec2(pixelAngle*t,0.0);
            vec3 normal = normalize(vec3(mountain(p.xz-e)-mountain(p.xz+e),
                2.0*e.x,mountain(p.xz-e.yx)-mountain(p.xz+e.yx)));
            float shade=1.0;
            for(int j=1;j<=18;j++) {
                float d=0.031*float(j*j);
                vec3 v=p+SUN_DIR*d;
                shade=min(shade,smoothstep(-0.07,0.09,(v.y-mountain(v.xz)+0.015)/d));
            }
            float snow=smoothstep(-0.3,0.6,p.y+normal.y-0.5);
            vec3 rock = vec3(0.006,0.012,0.025)*(0.65+normal.y)*(1.0+3.0*snow);
            rock += SUN_COLOR*shade*max(dot(normal,SUN_DIR),0.0)*(0.18+0.7*snow);
            float mist = 0.54+0.85*exp(-abs(p.y+1.8));
            float fog=1.0-exp(-0.0011*mist*(t-10.0)*(t-10.0));
            return mix(rock,mix(vec3(0.23,0.114,0.105),vec3(0.3,0.5,0.85),uDay)+SUN_COLOR*pow(mu,23.0)*0.68,fog);
        }
    }
    return sky;
}
vec3 render(vec2 fragCoord) {
    vec2 uv = (2.0 * fragCoord - iResolution.xy) / iResolution.y;
    vec3 ro = vec3(0.0,0.3,0.0);
    mat3 cam = cameraMatrix(ro,ro+vec3(0.0,0.188,-1.0),0.0);
    vec3 rd = normalize(cam * vec3(uv, 3.25));
    vec3 sky = horizon(rd, 2.0/(iResolution.y*3.25));
    if(rd.y <= 0.0) return sky;
    float t0 = max((CLOUD_BOTTOM-ro.y)/rd.y,3.0/-rd.z);
    float t1 = min((CLOUD_TOP-ro.y)/rd.y,14.0/-rd.z);
    if(t1 <= t0) return sky;
    float dt = (t1-t0)/float(STEPS);
    // Fixed screen-space jitter avoids temporal crawling in this single pass.
    float t = t0 + dt*(0.23+0.54*hash12(floor(fragCoord)));
    float mu = dot(rd, SUN_DIR);
    float phase = 4.0*PI*phaseDualHG(mu,0.72,-0.25,0.65);
    vec3 radiance = vec3(0.0);
    float transmittance = 1.0;
    for(int i=0; i<STEPS; i++, t+=dt) {
        vec3 p = ro+rd*t;
        float sigma = cloudDensity(p,OCTAVES,max(dt*0.25,2.0*t/(iResolution.y*3.25)));
        if(sigma <= 0.001) continue;
        // Short segments next to the sample resolve the bright cloud rim.
        float depth = 0.0, start = 0.0;
        for(int j=0; j<LIGHT_STEPS; j++) {
            float u = float(j+1)/float(LIGHT_STEPS);
            float end = 2.7*u*u;
            float ds = end-start;
            depth += cloudDensity(p+SUN_DIR*(start+0.5*ds),4,ds*0.22)*ds;
            start = end;
        }
        float single = mix(exp(-depth),beerPowder(depth),0.32-0.21*mu);
        vec3 sunlight = SUN_COLOR*(0.48*phase*single+0.88*exp(-depth*0.155));
        float h = (p.y-CLOUD_BOTTOM)/(CLOUD_TOP-CLOUD_BOTTOM);
        vec3 ambient = mix(vec3(0.036,0.052,0.105),vec3(0.3,0.36,0.46),uDay)*((0.42+2.85*h)*(0.65+0.7*exp(-sigma*0.11)));
        float alpha = 1.0-exp(-sigma*dt);
        radiance += transmittance*alpha*(sunlight+ambient);
        transmittance *= 1.0-alpha;
        if(transmittance < 0.003) break;
    }
    return sky*transmittance+radiance;
}
float bayer(vec2 p) {
    float v = 0.0, s = 1.0;
    for(int i=0;i<3;i++) {
        vec2 q = mod(floor(p), 2.0);
        s *= 0.25;
        v += (q.x+q.y == 1.0 ? (q.x > 0.5 ? 2.0 : 3.0) : (q.x > 0.5 ? 1.0 : 0.0))*s;
        p /= 2.0;
    }
    return v + 0.008;
}
void main() {
    vec3 col = linearToSrgb(tonemapAgX(render(gl_FragCoord.xy)));
    float val = clamp(dot(col, vec3(0.2126,0.7152,0.0722)), 0.0, 1.0);
    float tone = pow(clamp((val-0.12)/0.8, 0.0, 1.0), mix(1.1, 1.36, uDay));
    bool lit = tone > bayer(gl_FragCoord.xy);
    st_FragColor = vec4(lit == (uDay > 0.5) ? uPaper : uInk, 1.0);
}
