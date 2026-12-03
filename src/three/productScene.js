import * as THREE from 'three';
import { gsap } from 'gsap';
import { createStudioEnvironment } from './environment.js';
import { buildProducts } from './productModels.js';
import { radialTexture } from './textures.js';

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Vitrine 3D dos produtos: base giratória com luz de estúdio neutra,
 * troca de produto com um corte limpo de baixo para cima e giro por arraste.
 */
export function createProductViewer(canvas, { reduced = false, quality = 'high', initial = 'cartuchos' } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    return null;
  }
  const maxDpr = quality === 'low' ? 1.5 : 2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  scene.environment = createStudioEnvironment(renderer);
  scene.environmentIntensity = 0.95;

  const camera = new THREE.PerspectiveCamera(25, 1, 0.1, 100);
  const TARGET = new THREE.Vector3(0, 0.88, 0);
  const DIR = new THREE.Vector3(0, 0.34, 1).normalize();

  /* ---------- luzes: estúdio neutro ---------- */
  const key = new THREE.DirectionalLight(0xfff4e8, 2.5);
  key.position.set(-4, 7, 6);
  const fill = new THREE.DirectionalLight(0xe4ebf2, 0.7);
  fill.position.set(6, 1.5, 4);
  const rim = new THREE.SpotLight(0xffffff, 3.5, 40, 0.6, 1, 0);
  rim.position.set(4, 5.5, -6);
  const rim2 = new THREE.SpotLight(0xeef2f6, 2.2, 40, 0.6, 1, 0);
  rim2.position.set(-6, 3, -4);
  rim.target.position.set(0, 0.8, 0);
  rim2.target.position.set(0, 0.8, 0);
  scene.add(key, fill, rim, rim2, rim.target, rim2.target, new THREE.HemisphereLight(0xffffff, 0x1a1b1d, 0.4));

  /* ---------- base giratória (vitrine de loja) ---------- */
  const stage = new THREE.Group();
  scene.add(stage);
  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(2.3, 2.38, 0.18, 120),
    new THREE.MeshPhysicalMaterial({
      color: 0x34363a,
      roughness: 0.55,
      metalness: 0.05,
      clearcoat: 0.25,
      clearcoatRoughness: 0.5,
    }),
  );
  ped.position.y = -0.09;
  stage.add(ped);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: radialTexture([
        [0, 'rgba(0,0,0,0.85)'],
        [0.55, 'rgba(0,0,0,0.4)'],
        [1, 'rgba(0,0,0,0)'],
      ]),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.004;
  stage.add(shadow);

  const products = buildProducts({ anisotropy: renderer.capabilities.getMaxAnisotropy() });
  const holder = new THREE.Group();
  stage.add(holder);

  /* ---------- troca: o produto sai por baixo e o próximo sobe (corte limpo, sem brilho) ---------- */
  let currentKey = null;
  let current = null;
  let tl = null;

  function show(keyName) {
    if (keyName === currentKey) return;
    const next = products.get(keyName);
    const prev = current;
    currentKey = keyName;
    current = next;
    if (tl) tl.kill();
    holder.children.slice().forEach((child) => {
      if (child !== next.group && (!prev || child !== prev.group)) holder.remove(child);
    });
    shadow.scale.set(next.radius * 2.1, next.radius * 1.7, 1);

    if (reduced) {
      if (prev) holder.remove(prev.group);
      next.plane.constant = next.height + 0.2;
      holder.add(next.group);
      return;
    }

    tl = gsap.timeline();
    let start = 0;
    if (prev) {
      start = 0.3;
      tl.to(prev.plane, { constant: -0.05, duration: 0.38, ease: 'power2.in' }, 0);
      tl.call(() => holder.remove(prev.group), null, 0.39);
    }
    tl.call(() => {
      next.plane.constant = -0.05;
      if (!next.group.parent) holder.add(next.group);
    }, null, start);
    tl.to(next.plane, { constant: next.height + 0.2, duration: 0.8, ease: 'power2.out' }, start);
  }

  /* ---------- arrastar para girar ---------- */
  let rotY = 0;
  let vel = 0;
  let dragging = false;
  let lastX = 0;
  let idle = 10;
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    vel = 0;
    idle = 0;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    rotY += dx * 0.012;
    vel = dx * 0.012;
    idle = 0;
  });
  const end = () => {
    dragging = false;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('lostpointercapture', end);
  // só no desenvolvimento: fixar o ângulo da vitrine para conferir os modelos
  if (import.meta.env.DEV)
    window.__pv = {
      freeze(r) {
        rotY = r;
        vel = 0;
        idle = -1e9;
      },
      release() {
        idle = 10;
      },
    };

  /* ---------- tamanho e visibilidade ---------- */
  let width = 1;
  let height = 1;
  let dist = 10;
  function resize() {
    width = canvas.clientWidth || 1;
    height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const needH = 3.4 / (2 * tanH * 0.78);
    const needW = 5.4 / (2 * tanH * camera.aspect * 0.84);
    dist = Math.max(needH, needW);
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  let visible = false;
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
  });
  io.observe(canvas);

  let t = 0;
  function frame(_time, deltaMs) {
    if (!visible || !current) return;
    const dt = Math.min(0.05, deltaMs / 1000);
    t += dt;
    idle += dt;
    if (!dragging) {
      rotY += vel;
      vel *= 0.93;
      const auto = reduced ? 0 : Math.min(1, Math.max(0, idle - 1.2));
      rotY += dt * 0.32 * auto;
    }
    current.group.rotation.y = rotY;
    // apoiado na base, como numa vitrine (sem "flutuar")
    current.group.position.y = 0.0;
    current.update?.(reduced ? 0 : t, camera);

    camera.position.copy(TARGET).addScaledVector(DIR, dist);
    camera.lookAt(TARGET);
    renderer.render(scene, camera);
  }
  gsap.ticker.add(frame);

  show(initial);

  return {
    show,
    dispose() {
      gsap.ticker.remove(frame);
      ro.disconnect();
      io.disconnect();
      renderer.dispose();
    },
  };
}
