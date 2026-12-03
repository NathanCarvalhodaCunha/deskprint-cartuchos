import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildPrinter, P } from './printer.js';
import { createStudioEnvironment } from './environment.js';
import { createParticles } from './particles.js';
import {
  drawPaper,
  drawScreen,
  brandTexture,
  makeCanvas,
  toTexture,
  radialTexture,
  SCREEN_W,
  SCREEN_H,
} from './textures.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));

const CYAN = new THREE.Color(0x58b4e6); // LED azul comum de impressora
const STRIP = new THREE.Color(0xd6e8f4); // luz branca suave

/** Avanço do papel em passos curtos (como uma jato de tinta real) e ejeção final suave. */
export function steppedPaper(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const A = 0.84;
  const B = 0.82;
  if (t < A) {
    const N = 15;
    const k = (t / A) * N;
    const i = Math.floor(k);
    return ((i + smooth(0, 0.6, k - i)) / N) * B;
  }
  const u = (t - A) / (1 - A);
  return B + (1 - B) * (1 - Math.pow(1 - u, 3));
}

/** Liga a tela com "piscadas" antes de estabilizar. */
function flicker(x) {
  if (x <= 0) return 0;
  if (x < 0.12) return 0.85;
  if (x < 0.22) return 0.08;
  if (x < 0.3) return 0.7;
  if (x < 0.38) return 0.15;
  return 0.35 + 0.65 * smooth(0.38, 1, x);
}

const backdropVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;

const backdropFragment = /* glsl */ `
  uniform vec2 uCenter;
  uniform float uAspect;
  uniform float uIntensity;
  uniform float uTime;
  uniform vec3 uBase;
  uniform vec3 uGlowA;
  uniform vec3 uGlowB;
  varying vec2 vUv;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    vec2 p = vUv - uCenter;
    p.x *= uAspect;
    float d2 = dot(p, p);
    vec3 col = uBase;
    col += uGlowA * exp(-d2 * 2.6) * 0.95 * uIntensity;
    col += uGlowB * exp(-d2 * 15.0) * 0.16 * uIntensity;
    float band = exp(-pow((vUv.y - (uCenter.y - 0.17)) * 6.0, 2.0)) * exp(-p.x * p.x * 1.6);
    col += uGlowA * band * 0.3 * uIntensity;
    float lum = dot(col, vec3(0.333));
    col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * (0.0005 + lum * 0.045);
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    // sem pós-processamento (celular) o tom e o espaço de cor são aplicados aqui;
    // com o pós-processamento (render target) estes trechos não fazem nada
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * freeArea(): opcional — devolve a área livre para a impressora em pixels do canvas
 * ({ left, right, top, bottom, stacked }), medida no layout real da página.
 */
export function createHeroScene(canvas, { quality = 'high', reduced = false, freeArea = null } = {}) {
  // celular/aparelho fraco: sem pós-processamento, sem sombra projetada, sem verniz (clearcoat),
  // menos luzes e resolução menor — a abertura fica leve sem mudar a cena
  const low = quality === 'low';
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: low, // no computador o antisserrilhado vem do pós-processamento
      alpha: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    return null;
  }

  const maxDpr = low ? 1.25 : 1.75;
  let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = !low;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x151618, 1);

  const scene = new THREE.Scene();
  scene.environment = createStudioEnvironment(renderer);
  scene.environmentIntensity = 0;

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 140);

  /* ---------- fundo (brilho azul atrás da impressora) ---------- */
  const backdropMat = new THREE.ShaderMaterial({
    uniforms: {
      uCenter: { value: new THREE.Vector2(0.5, 0.5) },
      uAspect: { value: 1 },
      uIntensity: { value: 0 },
      uTime: { value: 0 },
      // estúdio grafite: um foco de luz neutro atrás da impressora (sem névoa azul).
      // O tone mapping "Neutral" esmaga tons escuros: #333435 aqui sai na tela como ~#151618 (o fundo da página).
      uBase: { value: new THREE.Color(0x333435) },
      uGlowA: { value: new THREE.Color(0x3c3e42) },
      uGlowB: { value: new THREE.Color(0x585b61) },
    },
    vertexShader: backdropVertex,
    fragmentShader: backdropFragment,
    depthWrite: false,
    depthTest: false,
  });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), backdropMat);
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -100;
  scene.add(backdrop);

  /* ---------- chão invisível que só recebe sombra ---------- */
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.6 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  if (!low) scene.add(floor);

  /* ---------- impressora ---------- */
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  // no celular a folha aparece pequena: textura com metade da resolução (4x menos para desenhar e enviar)
  const paperScale = low ? 0.5 : 1;
  const paperCanvas = drawPaper(makeCanvas(1024, 1448), paperScale);
  const paperTex = toTexture(paperCanvas, { anisotropy });
  const screenCanvas = makeCanvas(SCREEN_W, SCREEN_H);
  drawScreen(screenCanvas, 'off');
  const screenTex = toTexture(screenCanvas, { anisotropy: 4 });
  const brandCanvas = brandTexture('DESK PRINT');
  const brandTex = toTexture(brandCanvas, { anisotropy });

  const printer = buildPrinter({ paperMap: paperTex, screenMap: screenTex, brandMap: brandTex });
  if (low) {
    // o verniz (clearcoat) dobra o cálculo de luz de cada pixel: fora no celular
    printer.root.traverse((o) => {
      [].concat(o.material || []).forEach((m) => {
        if (m.isMeshPhysicalMaterial) m.clearcoat = 0;
      });
      o.castShadow = false;
      o.receiveShadow = false;
    });
  }
  const M = printer.materials;
  const inkMats = printer.refs.inkMaterials || [];
  const inkBase = inkMats.map((m) => m.emissiveIntensity);
  const pivot = new THREE.Group();
  pivot.add(printer.root);
  scene.add(pivot);

  // sombra de contato + brilho do LED no chão
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: radialTexture([
        [0, 'rgba(0,0,0,0.92)'],
        [0.5, 'rgba(0,0,0,0.55)'],
        [1, 'rgba(0,0,0,0)'],
      ]),
      transparent: true,
      depthWrite: false,
    }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.scale.set(6.6, 4.6, 1);
  blob.position.set(0.15, 0.004, 0.05);
  printer.root.add(blob);

  const floorGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: radialTexture([
        [0, 'rgba(42,212,255,0.5)'],
        [0.45, 'rgba(31,120,255,0.16)'],
        [1, 'rgba(0,0,0,0)'],
      ]),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.scale.set(5.2, 3.6, 1);
  floorGlow.position.set(0, 0.006, 2.7);
  // (o brilho colorido no chão saiu: visual mais sóbrio)

  /* ---------- luzes: estúdio fotográfico neutro ---------- */
  const hemi = new THREE.HemisphereLight(0xffffff, 0x1a1b1d, 0);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff4e8, 0);
  key.position.set(-5, 9, 6);
  key.target.position.set(0, 0.6, 0.4);
  key.castShadow = !low;
  const sm = low ? 1024 : 2048;
  key.shadow.mapSize.set(sm, sm);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 5;
  scene.add(key, key.target);

  const fill = new THREE.DirectionalLight(0xe4ebf2, 0);
  fill.position.set(8, 2.5, 3);
  scene.add(fill);

  const rim = new THREE.SpotLight(0xffffff, 0, 40, 0.55, 0.9, 0);
  rim.position.set(5, 6, -7);
  rim.target.position.set(0, 1, 0);
  scene.add(rim, rim.target);

  const rim2 = new THREE.SpotLight(0xe8eef5, 0, 40, 0.6, 1, 0);
  rim2.position.set(-7, 3.5, -5);
  rim2.target.position.set(0, 1, 0);
  scene.add(rim2, rim2.target);

  const mouseLight = new THREE.PointLight(0xffffff, 0, 16, 1.6);
  scene.add(mouseLight);

  // luzinhas locais da saída do papel e do painel: só no computador (cada luz pesa em todos os pixels)
  const slotLight = new THREE.PointLight(0xfff1df, 0, 4, 2);
  slotLight.position.set(0, 0.85, 2.15);
  if (!low) printer.root.add(slotLight);

  const panelLight = new THREE.PointLight(0xdff0ff, 0, 2.6, 2);
  panelLight.position.set(-1.4, 1.75, 1.7);
  if (!low) printer.root.add(panelLight);

  /* ---------- partículas (desligadas: visual menos "ficção científica") ---------- */
  const particles = createParticles({ count: 1 });

  /* ---------- pós-processamento (só no computador) ---------- */
  let composer = null;
  if (!low) {
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    // brilho bem contido: só a tela e os LEDs ganham um halo discreto
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.16, 0.4, 1.0));
    composer.addPass(new OutputPass());
  }

  /* ---------- estado controlado pela linha do tempo ---------- */
  const state = {
    particles: 0,
    reveal: 0,
    key: 0,
    panel: 0,
    tray: 0,
    printing: 0,
    paper: 0,
    frame: 0,
    dolly: 0,
  };

  let screenMode = 'off';
  let screenDrawn = '';
  const setScreen = (mode) => {
    screenMode = mode;
  };

  /* ---------- enquadramento responsivo ---------- */
  const TARGET = new THREE.Vector3(0.15, 1.05, 0.75);
  const DIR = new THREE.Vector3(0, 0.42, 1).normalize();
  const SIZE = { w: 6.9, h: 4.3 };
  let layout = null;
  let width = 1;
  let height = 1;

  function computeLayout() {
    const aspect = width / height;
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    let L;
    const A = freeArea ? freeArea() : null;
    if (A && A.right - A.left > 60 && A.bottom - A.top > 60) {
      // impressora centralizada no espaço livre ao lado do texto (ou acima dele, no layout empilhado)
      const fx = (A.left + A.right) / 2 / width;
      const fy = (A.top + A.bottom) / 2 / height;
      L = {
        fx,
        fy,
        fracW: ((A.right - A.left) / width) * 0.94,
        fracH: ((A.bottom - A.top) / height) * 0.9,
        fx0: A.stacked ? fx : 0.5,
        fy0: A.stacked ? Math.min(0.6, fy + 0.04) : 0.52,
        yaw: A.stacked ? -0.42 : -0.52,
      };
    } else if (aspect >= 1.15 && width >= 1280) {
      // computador
      L = { fx: 0.705, fy: 0.5, fracW: 0.46, fracH: 0.64, fx0: 0.5, fy0: 0.52, yaw: -0.52 };
    } else if (aspect >= 1.15 && width >= 861) {
      // tablet deitado / notebook pequeno: impressora mais à direita, sem invadir o texto
      L = { fx: 0.755, fy: 0.5, fracW: 0.4, fracH: 0.6, fx0: 0.5, fy0: 0.52, yaw: -0.5 };
    } else if (aspect >= 0.85) {
      L = { fx: 0.5, fy: 0.33, fracW: 0.66, fracH: 0.42, fx0: 0.5, fy0: 0.42, yaw: -0.45 };
    } else {
      L = { fx: 0.5, fy: 0.285, fracW: 0.92, fracH: 0.34, fx0: 0.5, fy0: 0.33, yaw: -0.42 };
    }
    const dH = SIZE.h / (L.fracH * 2 * tanH);
    const dW = SIZE.w / (L.fracW * 2 * tanH * aspect);
    L.dist = Math.max(dH, dW);
    return L;
  }

  let sizedAs = '';
  let canvasTop = 0;
  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    width = w;
    height = h;
    canvasTop = canvas.getBoundingClientRect().top + window.scrollY;
    // só realoca os buffers quando o tamanho muda de verdade (o texto ao lado também chama resize)
    const sig = `${w}x${h}@${dpr}`;
    if (sig !== sizedAs) {
      sizedAs = sig;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      if (composer) {
        composer.setPixelRatio(dpr);
        composer.setSize(w, h);
      }
    }
    camera.aspect = w / h;
    layout = computeLayout();
    backdropMat.uniforms.uAspect.value = w / h;
    particles.material.uniforms.uPixelRatio.value = dpr;
  }

  /* ---------- ponteiro ---------- */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, active: false };
  const hasHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const onPointer = (e) => {
    if (e.pointerType !== 'mouse' && !hasHover) return;
    const r = canvas.getBoundingClientRect();
    if (e.clientY > r.bottom) return;
    pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.ty = -(((e.clientY - r.top) / r.height) * 2 - 1);
    pointer.active = true;
  };
  window.addEventListener('pointermove', onPointer, { passive: true });

  /* ---------- loop ---------- */
  let active = true;
  let elapsed = 0;
  const tmp = new THREE.Vector3();
  const proj = new THREE.Vector3();
  let frameTimes = 0;
  let frameCount = 0;
  let lastPaper = -1;

  function updateScreen(pp) {
    // a barra de progresso da tela é redesenhada a cada 1% (a cada 4% no celular: menos envios de textura)
    const pct = low ? Math.round(pp * 25) * 4 : Math.round(pp * 100);
    const sig = screenMode === 'print' ? `print:${pct}` : screenMode;
    if (sig === screenDrawn) return;
    screenDrawn = sig;
    drawScreen(screenCanvas, screenMode, low ? pct / 100 : pp);
    screenTex.needsUpdate = true;
  }

  // shaders compilados em paralelo (quando o navegador permite) antes do primeiro quadro:
  // o primeiro desenho não trava a página
  let compiled = false;
  // no computador a cena é desenhada no buffer do pós-processamento: compila já para esse alvo
  const prevTarget = renderer.getRenderTarget();
  if (composer) renderer.setRenderTarget(composer.readBuffer);
  // (sem a extensão de compilação paralela, compila de uma vez, sem aviso no console)
  const parallel = renderer.extensions.has('KHR_parallel_shader_compile');
  let compiling;
  try {
    compiling = parallel ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera));
  } catch (err) {
    compiling = Promise.resolve();
  }
  const ready = compiling
    .catch(() => {})
    .then(() => {
      compiled = true;
    });
  renderer.setRenderTarget(prevTarget);

  function frame(time, dt) {
    if (!active || !layout || !compiled) return;
    dt = Math.min(dt, 0.05);
    elapsed += dt;
    const t = elapsed;
    const S = state;

    // ponteiro suavizado (ou órbita lenta em telas de toque)
    if (!pointer.active && !reduced) {
      pointer.tx = Math.sin(t * 0.23) * 0.35;
      pointer.ty = Math.sin(t * 0.17) * 0.18;
    }
    pointer.x = damp(pointer.x, reduced ? 0 : pointer.tx, 3.2, dt);
    pointer.y = damp(pointer.y, reduced ? 0 : pointer.ty, 3.2, dt);

    // rolagem da página (0 no topo → 1 quando o hero sai da tela); sem ler o layout a cada quadro
    const scrollT = reduced ? 0 : clamp01((window.scrollY - canvasTop) / Math.max(1, height));

    // câmera: dolly de entrada + deslocamento do quadro (centro → direita)
    const L = layout;
    const fx = lerp(L.fx0, L.fx, S.frame);
    const fy = lerp(L.fy0, L.fy, S.frame);
    const dist = L.dist * (1 + 0.24 * (1 - S.dolly)) * (1 + scrollT * 0.14);
    camera.position.copy(TARGET).addScaledVector(DIR, dist);
    camera.position.x += pointer.x * 0.45;
    camera.position.y += pointer.y * 0.3 - scrollT * 0.6;
    camera.lookAt(TARGET);
    camera.setViewOffset(width, height, (0.5 - fx) * width, (0.5 - fy) * height, width, height);

    // impressora: giro de entrada, respiração sutil, mouse e rolagem
    const idle = reduced ? 0 : Math.sin(t * 0.32) * 0.035;
    pivot.rotation.y = L.yaw + (1 - S.dolly) * 0.55 + idle + pointer.x * 0.16 + scrollT * 0.32;
    if (S.printing > 0 && !reduced) {
      pivot.position.x = Math.sin(t * 92) * 0.0032 * S.printing;
      pivot.position.y = Math.abs(Math.sin(t * 61)) * 0.0022 * S.printing;
    } else {
      pivot.position.set(0, 0, 0);
    }

    // luzes
    rim.intensity = 2.6 * S.reveal;
    rim2.intensity = 2.0 * S.reveal;
    key.intensity = 2.8 * S.key;
    fill.intensity = 0.8 * S.key;
    hemi.intensity = 0.45 * S.key;
    scene.environmentIntensity = 0.15 * S.reveal + 0.85 * S.key;
    mouseLight.intensity = 6 * S.key;
    tmp.set(pointer.x, pointer.y, 0.5).unproject(camera).sub(camera.position).normalize();
    mouseLight.position.copy(camera.position).addScaledVector(tmp, dist * 0.6);

    // painel, LEDs e mecanismo
    // com movimento reduzido o painel acende sem piscar
    const panelB = reduced ? smooth(0, 1, S.panel) : flicker(S.panel);
    M.screen.color.setScalar(1.05 * panelB);
    M.led.color.copy(CYAN).multiplyScalar(1.6 * panelB);
    const pulse = S.printing > 0 ? 0.9 + 0.1 * Math.sin(t * 9) : 1;
    M.strip.color.copy(STRIP).multiplyScalar(0.8 * panelB * pulse);
    M.head.color.copy(STRIP).multiplyScalar(0.8 * S.printing);
    printer.refs.head.position.x = Math.sin(t * 8.5) * 1.25;
    slotLight.intensity = (0.25 * panelB + 0.9 * S.printing) * (reduced ? 1 : pulse);
    // as tintas do tanque só brilham quando a impressora "acorda"
    const inkGlow = 0.2 * S.reveal + 0.8 * panelB;
    inkMats.forEach((m, i) => {
      m.emissiveIntensity = inkBase[i] * inkGlow;
    });
    panelLight.intensity = 0.45 * panelB;
    floorGlow.material.opacity = 0.32 * panelB + 0.3 * S.printing;

    // bandeja e papel
    printer.setTray(S.tray);
    const pp = steppedPaper(S.paper);
    if (pp !== lastPaper) {
      printer.updatePaper(pp * P.PAPER_OUT);
      printer.setFeed(pp);
      lastPaper = pp;
    }
    updateScreen(pp);

    // partículas e fundo
    const pu = particles.material.uniforms;
    pu.uTime.value = reduced ? 0 : t;
    pu.uOpacity.value = S.particles;
    pu.uReveal.value = S.particles * 1.2;

    proj.copy(TARGET).project(camera);
    backdropMat.uniforms.uCenter.value.set(proj.x * 0.5 + 0.5, proj.y * 0.5 + 0.5);
    backdropMat.uniforms.uIntensity.value = 0.3 * S.reveal + 0.7 * S.key;
    backdropMat.uniforms.uTime.value = t;

    if (composer) composer.render(dt);
    else renderer.render(scene, camera);

    // qualidade adaptativa: reduz a resolução se o quadro ficar pesado (no celular, decide mais cedo)
    frameTimes += dt;
    frameCount++;
    if (frameCount >= (low ? 30 : 90)) {
      const avg = frameTimes / frameCount;
      frameTimes = 0;
      frameCount = 0;
      if (avg > 0.024 && dpr > 1) {
        dpr = Math.max(1, dpr - 0.25);
        resize();
      }
    }
  }

  function redrawTextures() {
    drawPaper(paperCanvas, paperScale);
    paperTex.needsUpdate = true;
    const fresh = brandTexture('DESK PRINT');
    brandCanvas.getContext('2d').clearRect(0, 0, brandCanvas.width, brandCanvas.height);
    brandCanvas.getContext('2d').drawImage(fresh, 0, 0);
    brandTex.needsUpdate = true;
    screenDrawn = '';
  }

  const ro = new ResizeObserver(() => resize());
  ro.observe(canvas);
  resize();

  return {
    state,
    ready,
    setScreen,
    frame,
    resize,
    redrawTextures,
    setActive(v) {
      active = v;
    },
    get active() {
      return active;
    },
    renderOnce() {
      const was = active;
      active = true;
      frame(0, 0.016);
      active = was;
    },
    dispose() {
      ro.disconnect();
      window.removeEventListener('pointermove', onPointer);
      renderer.dispose();
    },
  };
}
