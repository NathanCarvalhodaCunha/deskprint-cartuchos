import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildPrinter, P } from './printer.js';
import {
  cartridgeLabel,
  tonerLabel,
  bottleLabel,
  screenMeshTexture,
  toTexture,
  drawScreen,
  drawPaper,
  makeCanvas,
  brandTexture,
  SCREEN_W,
  SCREEN_H,
} from './textures.js';

const rb = (w, h, d, r, s = 4) => new RoundedBoxGeometry(w, h, d, s, r);

function mesh(geo, mat, x = 0, y = 0, z = 0, parent = null) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (parent) parent.add(m);
  return m;
}

const glow = (hex, k) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });

function contactsTexture() {
  const c = makeCanvas(160, 136);
  const g = c.getContext('2d');
  g.fillStyle = '#b7782f';
  g.fillRect(0, 0, 160, 136);
  g.fillStyle = '#1a1308';
  for (let r = 0; r < 4; r++) {
    for (let k = 0; k < 5; k++) {
      g.beginPath();
      g.arc(22 + k * 29 + (r % 2) * 10, 22 + r * 30, 7, 0, Math.PI * 2);
      g.fill();
    }
  }
  return toTexture(c, { anisotropy: 2 });
}

/* ---------------------------------------------------------
   Cartucho jato de tinta
   --------------------------------------------------------- */
function inkCartridge(kind, aniso) {
  const g = new THREE.Group();
  const shell = new THREE.MeshPhysicalMaterial({
    color: kind === 'black' ? 0x15181d : 0x2b3039,
    roughness: 0.42,
    metalness: 0.05,
    clearcoat: 0.45,
    clearcoatRoughness: 0.3,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.6 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.25, metalness: 1 });
  const copper = new THREE.MeshStandardMaterial({ map: contactsTexture(), roughness: 0.3, metalness: 0.9 });
  const label = new THREE.MeshStandardMaterial({
    map: toTexture(cartridgeLabel(kind), { anisotropy: aniso }),
    roughness: 0.5,
  });

  mesh(rb(0.95, 1.2, 0.52, 0.06, 4), shell, 0, 0.72, 0, g);
  mesh(rb(0.62, 0.09, 0.36, 0.035, 3), shell, 0, 1.36, 0, g);
  mesh(rb(0.8, 0.14, 0.44, 0.03, 3), dark, 0, 0.07, 0, g);
  mesh(new THREE.BoxGeometry(0.46, 0.012, 0.15), metal, 0, -0.004, 0, g);
  mesh(new THREE.PlaneGeometry(0.8, 0.9), label, 0, 0.76, 0.2612, g);
  const flex = mesh(new THREE.PlaneGeometry(0.4, 0.34), copper, 0.4762, 0.36, 0, g);
  flex.rotation.y = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 16), dark, 0.24, 1.33, 0.08, g);
  return g;
}

function makeCartridges(aniso) {
  const g = new THREE.Group();
  const black = inkCartridge('black', aniso);
  black.position.set(-0.6, 0, 0.32);
  black.rotation.y = 0.42;
  g.add(black);
  const color = inkCartridge('color', aniso);
  color.position.set(0.66, 0, -0.3);
  color.rotation.y = -0.32;
  g.add(color);
  g.scale.setScalar(1.32);
  return { group: g, height: 1.45 * 1.32, radius: 1.75 };
}

/* ---------------------------------------------------------
   Toner (impressora a laser)
   --------------------------------------------------------- */
function gearGeometry(r = 0.2, teeth = 18, depth = 0.06) {
  const shape = new THREE.Shape();
  const n = teeth * 2;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const rr = i % 2 === 0 ? r : r * 0.84;
    if (i === 0) shape.moveTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    else shape.lineTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    shape.lineTo(Math.cos(a1) * rr, Math.sin(a1) * rr);
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, r * 0.32, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
}

function makeToner(aniso) {
  const g = new THREE.Group();
  const shell = new THREE.MeshPhysicalMaterial({
    color: 0x16191e,
    roughness: 0.48,
    metalness: 0.05,
    clearcoat: 0.35,
    clearcoatRoughness: 0.35,
  });
  const capMat = new THREE.MeshPhysicalMaterial({ color: 0x2b313a, roughness: 0.4, metalness: 0.1, clearcoat: 0.4 });
  const drumMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f6478,
    roughness: 0.16,
    metalness: 0.55,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.3, metalness: 1 });
  const label = new THREE.MeshStandardMaterial({
    map: toTexture(tonerLabel(), { anisotropy: aniso }),
    roughness: 0.5,
  });

  // perfil com recorte frontal inferior para o cilindro
  const s = new THREE.Shape();
  s.moveTo(-0.42, 0);
  s.lineTo(0.12, 0);
  s.lineTo(0.16, 0.33);
  s.lineTo(0.48, 0.37);
  s.quadraticCurveTo(0.54, 0.38, 0.54, 0.43);
  s.lineTo(0.54, 0.7);
  s.quadraticCurveTo(0.54, 0.84, 0.36, 0.86);
  s.lineTo(-0.34, 0.92);
  s.quadraticCurveTo(-0.56, 0.94, -0.56, 0.72);
  s.lineTo(-0.56, 0.16);
  s.quadraticCurveTo(-0.56, 0, -0.42, 0);

  const L = 3.0;
  const bodyGeo = new THREE.ExtrudeGeometry(s, {
    depth: L,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 4,
    curveSegments: 16,
  });
  bodyGeo.translate(0, 0, -L / 2);
  const body = mesh(bodyGeo, shell, 0, 0.04, 0, g);
  body.rotation.y = -Math.PI / 2;

  const capGeo = new THREE.ExtrudeGeometry(s, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 3,
    curveSegments: 16,
  });
  capGeo.translate(0, 0, -0.08);
  for (const sx of [-1, 1]) {
    const c = mesh(capGeo, capMat, sx * (L / 2 + 0.12), 0.03, 0, g);
    c.rotation.y = -Math.PI / 2;
    c.scale.set(1.04, 1.04, 1);
  }

  const drum = mesh(new THREE.CylinderGeometry(0.155, 0.155, L - 0.1, 48), drumMat, 0, 0.2, 0.33, g);
  drum.rotation.z = Math.PI / 2;
  const gear = mesh(gearGeometry(0.2, 18, 0.06), metal, L / 2 + 0.24, 0.32, 0.12, g);
  gear.rotation.y = Math.PI / 2;
  const gear2 = mesh(gearGeometry(0.12, 12, 0.05), capMat, L / 2 + 0.23, 0.62, -0.18, g);
  gear2.rotation.y = Math.PI / 2;

  const handle = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.55, 0.9, -0.08),
    new THREE.Vector3(-0.42, 1.12, -0.08),
    new THREE.Vector3(0.42, 1.12, -0.08),
    new THREE.Vector3(0.55, 0.9, -0.08),
  ]);
  mesh(new THREE.TubeGeometry(handle, 40, 0.045, 12, false), capMat, 0, 0.02, 0, g);

  mesh(new THREE.PlaneGeometry(1.6, 0.3), label, -0.2, 0.6, 0.577, g);

  g.rotation.y = -0.35;
  const wrap = new THREE.Group();
  wrap.add(g);
  wrap.scale.setScalar(1.05);
  return { group: wrap, height: 1.25, radius: 1.9 };
}

/* ---------------------------------------------------------
   Frascos de tinta CMYK
   --------------------------------------------------------- */
function ribbedCylinder(r, h, seg = 48) {
  const geo = new THREE.CylinderGeometry(r, r, h, seg, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    if (Math.abs(Math.hypot(x, z) - r) > 1e-4) continue;
    const a = Math.atan2(x, z);
    const k = 1 + 0.03 * Math.sign(Math.cos((a * seg) / 2) || 1);
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

const glassMaterial = () =>
  new THREE.MeshPhysicalMaterial({
    color: 0xeaf6ff,
    roughness: 0.06,
    metalness: 0,
    transparent: true,
    opacity: 0.24,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    depthWrite: false,
  });

function makeBottles(aniso) {
  const g = new THREE.Group();
  const prof = [
    [0, 0],
    [0.3, 0],
    [0.34, 0.025],
    [0.355, 0.08],
    [0.355, 1.02],
    [0.34, 1.14],
    [0.28, 1.26],
    [0.19, 1.34],
    [0.165, 1.38],
    [0.165, 1.46],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const bottleGeo = new THREE.LatheGeometry(prof, 64);
  const glass = glassMaterial();
  const capGeo = ribbedCylinder(0.19, 0.3, 56);
  const capMat = new THREE.MeshPhysicalMaterial({ color: 0x0f1115, roughness: 0.32, clearcoat: 0.6 });
  const nozzleGeo = new THREE.CylinderGeometry(0.07, 0.09, 0.1, 24);
  const labelGeo = new THREE.CylinderGeometry(0.358, 0.358, 0.5, 64, 1, true);

  const inks = [
    ['C', 'CIANO', 0x19c3f2, '#19c3f2', 0.8],
    ['M', 'MAGENTA', 0xff3d8b, '#ff3d8b', 0.66],
    ['Y', 'AMARELO', 0xffd23f, '#ffd23f', 0.72],
    ['K', 'PRETO', 0x1b1e23, '#2b3038', 0.88],
  ];
  inks.forEach(([letter, name, hex, css, fill], i) => {
    const b = new THREE.Group();
    const inkMat = new THREE.MeshPhysicalMaterial({
      color: hex,
      roughness: 0.15,
      clearcoat: 1,
      emissive: hex,
      emissiveIntensity: letter === 'K' ? 0.01 : 0.05,
    });
    const h = fill;
    mesh(new THREE.CylinderGeometry(0.33, 0.33, h, 48), inkMat, 0, 0.03 + h / 2, 0, b);
    mesh(bottleGeo, glass, 0, 0, 0, b);
    const label = mesh(
      labelGeo,
      new THREE.MeshStandardMaterial({ map: toTexture(bottleLabel(letter, name, css), { anisotropy: aniso }), roughness: 0.45 }),
      0,
      0.46,
      0,
      b,
    );
    label.rotation.y = Math.PI;
    mesh(capGeo, capMat, 0, 1.46 + 0.15, 0, b);
    mesh(nozzleGeo, capMat, 0, 1.81, 0, b);
    const arc = [0.16, -0.14, -0.14, 0.16][i];
    b.position.set(-1.14 + i * 0.76, 0, arc);
    b.rotation.y = [0.35, 0.12, -0.12, -0.35][i];
    g.add(b);
  });
  g.scale.setScalar(1.1);
  return { group: g, height: 1.86 * 1.1, radius: 1.95 };
}

/* ---------------------------------------------------------
   Serigrafia: tela com estêncil + rodo
   --------------------------------------------------------- */
function makeScreenPrint(aniso) {
  const g = new THREE.Group();
  const alu = new THREE.MeshStandardMaterial({ color: 0xb8c2cf, roughness: 0.32, metalness: 1 });
  const meshMat = new THREE.MeshStandardMaterial({
    map: toTexture(screenMeshTexture(), { anisotropy: aniso }),
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const FW = 2.7;
  const FH = 1.98;
  const T = 0.11;
  const frame = new THREE.Group();
  mesh(new THREE.BoxGeometry(FW, T, T), alu, 0, FH / 2 - T / 2, 0, frame);
  mesh(new THREE.BoxGeometry(FW, T, T), alu, 0, -FH / 2 + T / 2, 0, frame);
  mesh(new THREE.BoxGeometry(T, FH - 2 * T, T), alu, -FW / 2 + T / 2, 0, 0, frame);
  mesh(new THREE.BoxGeometry(T, FH - 2 * T, T), alu, FW / 2 - T / 2, 0, 0, frame);
  mesh(new THREE.PlaneGeometry(FW - 2 * T, FH - 2 * T), meshMat, 0, 0, -T / 2 + 0.006, frame);
  const inkMat = new THREE.MeshPhysicalMaterial({
    color: 0x19c3f2,
    roughness: 0.1,
    clearcoat: 1,
    emissive: 0x19c3f2,
    emissiveIntensity: 0.04,
  });
  const puddle = mesh(new THREE.SphereGeometry(0.5, 32, 16), inkMat, -0.25, -FH / 2 + T + 0.07, -T / 2 + 0.04, frame);
  puddle.scale.set(1.5, 0.12, 0.1);
  const tilt = 0.3;
  frame.rotation.x = -tilt;
  frame.position.set(0, (FH / 2) * Math.cos(tilt) + 0.02, -0.3);
  g.add(frame);

  const handleMat = new THREE.MeshPhysicalMaterial({ color: 0x2a3340, roughness: 0.32, metalness: 0.6, clearcoat: 0.5 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x1d7a74, roughness: 0.55 });
  const sq = new THREE.Group();
  mesh(rb(2.3, 0.34, 0.13, 0.05, 3), handleMat, 0, 0.36, 0, sq);
  mesh(rb(2.3, 0.24, 0.06, 0.012, 2), bladeMat, 0, 0.1, 0, sq);
  mesh(rb(0.5, 0.05, 0.14, 0.02, 2), handleMat, 0, 0.55, 0, sq);
  sq.rotation.set(-0.42, 0.28, -0.1);
  sq.position.set(0.2, 0.0, 0.78);
  g.add(sq);
  return { group: g, height: 2.05, radius: 1.75 };
}

/* ---------------------------------------------------------
   Recarga: cartucho + seringa de tinta + anel de ciclo
   --------------------------------------------------------- */
function makeRefill(aniso) {
  const g = new THREE.Group();
  const cart = inkCartridge('black', aniso);
  cart.position.set(0.3, 0, 0);
  cart.rotation.y = -0.4;
  cart.scale.setScalar(1.25);
  g.add(cart);

  const syringe = new THREE.Group();
  const glass = glassMaterial();
  glass.opacity = 0.3;
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9c3cf, roughness: 0.2, metalness: 1 });
  const plastic = new THREE.MeshPhysicalMaterial({ color: 0xe9eef4, roughness: 0.35, clearcoat: 0.6 });
  const ink = new THREE.MeshPhysicalMaterial({
    color: 0x19c3f2,
    roughness: 0.12,
    clearcoat: 1,
    emissive: 0x19c3f2,
    emissiveIntensity: 0.06,
  });
  mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.25, 40, 1, true), glass, 0, 0, 0, syringe);
  mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.78, 40), ink, 0, 0.22, 0, syringe);
  mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 40), plastic, 0, -0.2, 0, syringe);
  mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 16), plastic, 0, -0.52, 0, syringe);
  mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 40), plastic, 0, -0.84, 0, syringe);
  mesh(rb(0.56, 0.035, 0.18, 0.015, 2), plastic, 0, -0.62, 0, syringe);
  mesh(new THREE.ConeGeometry(0.16, 0.16, 32), plastic, 0, 0.7, 0, syringe);
  mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.55, 8), metal, 0, 1.05, 0, syringe);
  syringe.rotation.set(0, 0.5, -Math.PI / 2 + 0.06);
  syringe.position.set(-0.85, 0.18, 0.7);
  g.add(syringe);

  return {
    group: g,
    height: 1.95,
    radius: 1.6,
  };
}

/* ---------------------------------------------------------
   Assistência técnica: impressora aberta com varredura de diagnóstico
   --------------------------------------------------------- */
function makeService() {
  const g = new THREE.Group();
  const screenCanvas = makeCanvas(SCREEN_W, SCREEN_H);
  drawScreen(screenCanvas, 'ready');
  const pr = buildPrinter({
    screenMap: toTexture(screenCanvas),
    brandMap: toTexture(brandTexture('DESK PRINT')),
  });
  pr.setLid(1);
  pr.setTray(0);
  const M = pr.materials;
  M.screen.color.setScalar(1.0);
  M.led.color.set(0x58b4e6).multiplyScalar(1.4);
  M.strip.color.set(0xd6e8f4).multiplyScalar(0.7);
  pr.root.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
  });
  pr.root.scale.setScalar(0.47);
  pr.root.position.z = 0.17;
  pr.root.rotation.y = 0;
  g.add(pr.root);

  return {
    group: g,
    height: 1.7,
    radius: 1.6,
  };
}

/* ---------------------------------------------------------
   Impressoras: impressora fechada, pronta, com a folha impressa na bandeja
   --------------------------------------------------------- */
function makePrinterShowcase(aniso) {
  const g = new THREE.Group();
  const screenCanvas = makeCanvas(SCREEN_W, SCREEN_H);
  drawScreen(screenCanvas, 'ready');
  const pr = buildPrinter({
    paperMap: toTexture(drawPaper(makeCanvas(1024, 1448)), { anisotropy: aniso }),
    screenMap: toTexture(screenCanvas),
    brandMap: toTexture(brandTexture('DESK PRINT')),
    trayOut: 1,
  });
  pr.setLid(0);
  pr.setFeed(1);
  pr.updatePaper(P.PAPER_OUT);
  const M = pr.materials;
  M.screen.color.setScalar(1.0);
  M.led.color.set(0x58b4e6).multiplyScalar(1.4);
  M.strip.color.set(0xd6e8f4).multiplyScalar(0.7);
  pr.root.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
  });
  pr.root.scale.setScalar(0.5);
  pr.root.position.z = -0.25;
  g.add(pr.root);
  return { group: g, height: 1.9, radius: 1.7 };
}

/** Monta todos os produtos e prepara um plano de corte por produto (efeito de varredura). */
export function buildProducts({ anisotropy = 4 } = {}) {
  const defs = {
    cartuchos: () => makeCartridges(anisotropy),
    toners: () => makeToner(anisotropy),
    tintas: () => makeBottles(anisotropy),
    impressoras: () => makePrinterShowcase(anisotropy),
    serigrafia: () => makeScreenPrint(anisotropy),
    recarga: () => makeRefill(anisotropy),
    assistencia: () => makeService(),
  };
  const cache = new Map();
  return {
    get(key) {
      if (!cache.has(key)) {
        const p = (defs[key] || defs.cartuchos)();
        p.plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), p.height + 0.2);
        const mats = new Set();
        p.group.traverse((o) => {
          if (o.material) [].concat(o.material).forEach((m) => mats.add(m));
        });
        mats.forEach((m) => {
          m.clippingPlanes = [p.plane];
        });
        cache.set(key, p);
      }
      return cache.get(key);
    },
  };
}
