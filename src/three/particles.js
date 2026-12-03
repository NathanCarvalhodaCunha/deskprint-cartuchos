import * as THREE from 'three';

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uReveal;
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aThr;
  attribute vec3 aColor;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec3 p = position;
    p.y = mod(p.y + 1.0 + uTime * aSpeed, 9.0) - 1.0;
    p.x += sin(uTime * 0.21 + aPhase) * 0.4;
    p.z += cos(uTime * 0.17 + aPhase * 1.7) * 0.4;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uPixelRatio * (12.0 / max(1.0, -mv.z));

    float twinkle = 0.4 + 0.6 * pow(abs(sin(uTime * (0.5 + aSpeed * 4.0) + aPhase)), 3.0);
    float reveal = smoothstep(aThr, aThr + 0.2, uReveal);
    float edge = smoothstep(-1.0, 0.2, p.y) * (1.0 - smoothstep(6.4, 8.0, p.y));
    float bokeh = clamp(3.5 / aSize, 0.06, 1.0);
    vAlpha = twinkle * reveal * edge * bokeh;
    vColor = aColor;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uOpacity;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    a *= a;
    gl_FragColor = vec4(vColor * a * vAlpha * uOpacity * 1.5, 1.0);
  }
`;

/** Pontos de luz e partículas flutuando em volta da impressora. */
export function createParticles({ count = 700 } = {}) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const phase = new Float32Array(count);
  const speed = new Float32Array(count);
  const thr = new Float32Array(count);
  const color = new Float32Array(count * 3);
  const palette = [
    new THREE.Color(0x2ad4ff),
    new THREE.Color(0xbfe9ff),
    new THREE.Color(0x3d7bff),
    new THREE.Color(0xffffff),
  ];

  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() * 2 - 1) * 11;
    pos[i * 3 + 1] = -1 + Math.random() * 9;
    pos[i * 3 + 2] = -12 + Math.random() * 15;
    const big = Math.random() < 0.05;
    size[i] = big ? 12 + Math.random() * 16 : 1.2 + Math.random() * 2.6;
    phase[i] = Math.random() * Math.PI * 2;
    speed[i] = 0.04 + Math.random() * 0.16;
    thr[i] = Math.random();
    const c = palette[Math.random() < 0.55 ? 0 : Math.floor(Math.random() * palette.length)];
    color[i * 3] = c.r;
    color[i * 3 + 1] = c.g;
    color[i * 3 + 2] = c.b;
  }

  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
  geo.setAttribute('aThr', new THREE.BufferAttribute(thr, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uOpacity: { value: 0 },
      uReveal: { value: 0 },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  return points;
}
