export const SNOISE3D = /* glsl */ `
vec3 mod289(vec3 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 mod289(vec4 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 permute(vec4 x){ return mod289(((x*34.0)+1.0)*x); }
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);

  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);

  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;

  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));

  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);

  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);

  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);

  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);

  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;

  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}

float fbm3(vec3 p){
  float f = 0.0;
  float amp = 0.5;
  for(int i = 0; i < 5; i++){
    f += amp * snoise(p);
    p = p * 2.02 + vec3(11.3, 7.7, 5.1);
    amp *= 0.5;
  }
  return f;
}
`;

/* ------------------------------------------------------------------ */
/*  Sun plasma                                                         */
/* ------------------------------------------------------------------ */

export const sunVertexShader = /* glsl */ `
uniform float uTime;
uniform float uOpen;

varying vec3 vObjPos;
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying float vNoise;
varying float vTunnel;

${SNOISE3D}

void main(){
  vec3 dir = normalize(position);
  float slow = uTime * 0.12;

  float n = fbm3(dir * 3.0 + vec3(slow, -slow * 0.7, slow * 0.4));
  float n2 = fbm3(dir * 9.0 - vec3(0.0, slow * 2.2, 0.0));
  float cells = snoise(dir * 26.0 + vec3(0.0, 0.0, slow * 3.0));
  vNoise = n * 0.62 + n2 * 0.3 + cells * 0.08;

  vTunnel = 0.0;
  vec3 displaced = position;
  displaced += dir * vNoise * 4.5;

  float holeMask = (1.0 - smoothstep(0.0, 0.55, length(dir.xy))) * smoothstep(0.15, -0.55, dir.z);
  float tunnelPush = holeMask * uOpen;
  displaced.xy += dir.xy * tunnelPush * 150.0;
  vTunnel = tunnelPush;

  vObjPos = displaced;
  vNormalW = normalize(mat3(modelMatrix) * dir);
  vec4 world = modelMatrix * vec4(displaced, 1.0);
  vWorldPos = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const sunFragmentShader = /* glsl */ `
uniform float uTime;
uniform vec3 uCamPos;

varying vec3 vObjPos;
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying float vNoise;
varying float vTunnel;

void main(){
  float t = vNoise * 0.5 + 0.5;

  vec3 cEmber  = vec3(0.28, 0.02, 0.0);
  vec3 cOrange = vec3(1.00, 0.32, 0.02);
  vec3 cGold   = vec3(1.00, 0.78, 0.22);
  vec3 cWhite  = vec3(1.00, 0.98, 0.90);

  vec3 color = mix(cEmber, cOrange, smoothstep(0.15, 0.45, t));
  color = mix(color, cGold, smoothstep(0.45, 0.72, t));
  color = mix(color, cWhite, smoothstep(0.72, 0.95, t));

  vec3 viewDir = normalize(uCamPos - vWorldPos);
  vec3 nrm = normalize(vNormalW);
  if(!gl_FrontFacing) nrm = -nrm;
  float fresnel = pow(1.0 - abs(dot(nrm, viewDir)), 2.2);

  float heat = 1.05 + t * 1.35 + fresnel * 1.7;
  color *= heat;

  color = mix(color, vec3(1.7, 0.95, 0.35), vTunnel * 0.6);

  gl_FragColor = vec4(color, 1.0);
}
`;

/* ------------------------------------------------------------------ */
/*  Corona / atmosphere fresnel shells                                 */
/* ------------------------------------------------------------------ */

export const glowVertexShader = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vWorldPos;

void main(){
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const glowFragmentShader = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uCamPos;
uniform float uPower;
uniform float uStrength;

varying vec3 vNormalW;
varying vec3 vWorldPos;

void main(){
  vec3 viewDir = normalize(uCamPos - vWorldPos);
  vec3 nrm = normalize(vNormalW);
  if(!gl_FrontFacing) nrm = -nrm;
  float rim = pow(1.0 - abs(dot(nrm, viewDir)), uPower);
  gl_FragColor = vec4(uColor, 1.0) * rim * uStrength;
}
`;

/* ------------------------------------------------------------------ */
/*  Deep space skybox: nebula                                          */
/* ------------------------------------------------------------------ */

export const nebulaVertexShader = /* glsl */ `
varying vec3 vDir;

void main(){
  vDir = normalize(position);
  vec4 world = modelMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const nebulaFragmentShader = /* glsl */ `
uniform float uTime;

varying vec3 vDir;

${SNOISE3D}

void main(){
  vec3 d = vDir;

  float n1 = fbm3(d * 2.4 + vec3(0.0, uTime * 0.004, 0.0));
  float n2 = fbm3(d * 5.5 + vec3(4.7, -1.3, uTime * 0.006));
  float clouds = smoothstep(0.05, 0.85, n1 * 0.65 + n2 * 0.45 + 0.15);

  vec3 cMagenta = vec3(0.45, 0.08, 0.42);
  vec3 cBlue    = vec3(0.05, 0.16, 0.48);
  vec3 cCyan    = vec3(0.06, 0.38, 0.45);
  vec3 cEmber   = vec3(0.42, 0.14, 0.05);

  vec3 col = mix(cBlue, cMagenta, smoothstep(-0.4, 0.7, d.x + n2));
  col = mix(col, cCyan, smoothstep(0.2, 0.9, d.y * 0.5 + n1 * 0.6 + 0.25));
  col = mix(col, cEmber, smoothstep(0.45, 1.0, n1 * n2 * 2.4));

  float dust = smoothstep(0.4, 1.0, fbm3(d * 12.0)) * 0.35;
  col += vec3(dust * 0.5, dust * 0.4, dust * 0.7);

  col *= clouds * 0.9;
  gl_FragColor = vec4(col, 1.0);
}
`;

/* ------------------------------------------------------------------ */
/*  Starfield points                                                   */
/* ------------------------------------------------------------------ */

export const starVertexShader = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
attribute float aTwinkle;

uniform float uTime;
uniform float uPixelRatio;

varying vec3 vColor;
varying float vAlpha;

void main(){
  vColor = aColor;
  vAlpha = 0.7 + 0.3 * sin(uTime * (0.6 + aTwinkle * 2.4) + aTwinkle * 40.0);

  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uPixelRatio * (420.0 / max(1.0, -mv.z));
  gl_PointSize = clamp(gl_PointSize, 1.0, 26.0);
  gl_Position = projectionMatrix * mv;
}
`;

export const starFragmentShader = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;

void main(){
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  float core = smoothstep(0.5, 0.05, d);
  float halo = smoothstep(0.5, 0.18, d) * 0.55;
  float a = (core + halo) * vAlpha;
  if(a < 0.01) discard;
  gl_FragColor = vec4(vColor, a);
}
`;

/* ------------------------------------------------------------------ */
/*  Hyperspace warp streaks                                            */
/* ------------------------------------------------------------------ */

export const warpVertexShader = /* glsl */ `
attribute float aFade;

varying float vFade;

void main(){
  vFade = aFade;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const warpFragmentShader = /* glsl */ `
uniform float uOpacity;
uniform vec3 uColor;

varying float vFade;

void main(){
  gl_FragColor = vec4(uColor, vFade * uOpacity);
}
`;

/* ------------------------------------------------------------------ */
/*  Gas giant                                                          */
/* ------------------------------------------------------------------ */

export const gasGiantVertexShader = /* glsl */ `
varying vec3 vDir;
varying vec3 vNormalW;
varying vec3 vWorldPos;

void main(){
  vDir = normalize(position);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const gasGiantFragmentShader = /* glsl */ `
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uLightDir;

varying vec3 vDir;
varying vec3 vNormalW;
varying vec3 vWorldPos;

${SNOISE3D}

void main(){
  vec3 d = vDir;
  float t = uTime * 0.01;

  float warp = fbm3(d * vec3(3.0, 7.0, 3.0) + vec3(0.0, t, 0.0)) * 0.55;
  float bands = fbm3(vec3(d.y * 9.0 + warp * 2.4, d.y * 26.0 - warp * 1.4, t * 2.0));

  vec3 cDeep  = vec3(0.36, 0.19, 0.10);
  vec3 cCream = vec3(0.85, 0.71, 0.50);
  vec3 cRust  = vec3(0.62, 0.34, 0.16);
  vec3 cPale  = vec3(0.93, 0.87, 0.74);

  vec3 col = mix(cDeep, cCream, smoothstep(-0.55, 0.55, bands));
  col = mix(col, cRust, smoothstep(0.1, 0.8, bands) * smoothstep(-0.2, 0.5, snoise(vec3(d.y * 5.0, t, 1.7))));
  col = mix(col, cPale, smoothstep(0.62, 1.0, bands));

  float storm = smoothstep(0.55, 0.95, fbm3(d * 6.0 + vec3(t * 3.0, 0.0, 2.2)));
  col = mix(col, vec3(0.78, 0.28, 0.12), storm * 0.55);

  vec3 nrm = normalize(vNormalW);
  float diff = max(dot(nrm, normalize(uLightDir)), 0.0);
  col *= 0.16 + diff * 1.05;

  vec3 viewDir = normalize(uCamPos - vWorldPos);
  float fresnel = pow(1.0 - max(dot(nrm, viewDir), 0.0), 2.6);
  col += vec3(0.95, 0.62, 0.3) * fresnel * 0.75;

  gl_FragColor = vec4(col, 1.0);
}
`;

/* ------------------------------------------------------------------ */
/*  Gas giant rings                                                    */
/* ------------------------------------------------------------------ */

export const ringsVertexShader = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorldPos;

void main(){
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const ringsFragmentShader = /* glsl */ `
uniform float uTime;
uniform vec3 uCamPos;

varying vec2 vUv;
varying vec3 vWorldPos;

${SNOISE3D}

void main(){
  float r = vUv.x;
  float ang = vUv.y;

  float bands = snoise(vec3(r * 42.0, 0.0, 0.0)) * 0.5
              + snoise(vec3(r * 110.0, 3.7, 0.0)) * 0.3
              + snoise(vec3(r * 260.0, 9.1, 0.0)) * 0.2;
  float density = smoothstep(-0.35, 0.55, bands);

  float gaps = smoothstep(0.28, 0.34, abs(r - 0.52)) * smoothstep(0.66, 0.72, abs(r - 0.52));
  density *= 0.25 + 0.75 * gaps;
  density *= smoothstep(0.0, 0.06, r) * (1.0 - smoothstep(0.93, 1.0, r));

  float shimmer = 0.85 + 0.15 * snoise(vec3(ang * 40.0, r * 60.0, uTime * 0.05));
  density *= shimmer;

  vec3 cIce  = vec3(0.87, 0.82, 0.72);
  vec3 cGold = vec3(0.76, 0.60, 0.40);
  vec3 col = mix(cIce, cGold, smoothstep(0.2, 0.9, bands * 0.5 + 0.5));

  float alpha = density * 0.85;
  if(alpha < 0.01) discard;
  gl_FragColor = vec4(col * (0.75 + density * 0.5), alpha);
}
`;

/* ------------------------------------------------------------------ */
/*  Liquid chrome hover deformation (injected into standard materials) */
/* ------------------------------------------------------------------ */

export const chromeDeformSnippet = /* glsl */ `
uniform float uHover;
uniform float uHoverTime;
{
  vec3 sd = normalize(transformed + vec3(0.0001));
  float hn = snoise(sd * 1.6 + uHoverTime * 0.35);
  float hn2 = snoise(sd * 4.2 - uHoverTime * 0.6);
  float melt = uHover * (hn * 0.9 + hn2 * 0.35) + sin(uHoverTime * 2.6) * 0.06 * uHover;
  transformed += normal * melt;
}
`;
