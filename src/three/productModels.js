import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildPrinter, P } from './printer.js';
import {
  cartridgeLabel,
  tonerLabel,
  bottleLabel,
  screenMeshTexture,
  markPrintTexture,
  inkCanLabel,
  multimeterFace,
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

/** Barra cilíndrica de a até b (pés, hastes). */
function rod(a, b, r, mat, parent) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, dir.length(), 12), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(m);
  return m;
}

/* ---------------------------------------------------------
   Serigrafia: tela com o estêncil do dP, camiseta estampada, rodo e latas de tinta
   --------------------------------------------------------- */
/** Contorno de uma camiseta vista de frente: barra em y = 0, ombros em y = 1. */
function shirtShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.15, 1.0);
  s.bezierCurveTo(-0.14, 0.92, -0.075, 0.885, 0, 0.885); // gola
  s.bezierCurveTo(0.075, 0.885, 0.14, 0.92, 0.15, 1.0);
  s.lineTo(0.4, 0.955); // ombro
  s.lineTo(0.63, 0.79); // manga
  s.quadraticCurveTo(0.6, 0.72, 0.535, 0.655); // punho
  s.lineTo(0.415, 0.715); // axila
  s.quadraticCurveTo(0.395, 0.36, 0.41, 0.0); // lateral
  s.quadraticCurveTo(0, -0.03, -0.41, 0.0); // barra
  s.quadraticCurveTo(-0.395, 0.36, -0.415, 0.715);
  s.lineTo(-0.535, 0.655);
  s.quadraticCurveTo(-0.6, 0.72, -0.63, 0.79);
  s.lineTo(-0.4, 0.955);
  s.closePath();
  return s;
}

/** Faixa de ribana da gola (entre a gola e uma curva um pouco mais baixa). */
function collarShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.15, 1.0);
  s.bezierCurveTo(-0.14, 0.92, -0.075, 0.885, 0, 0.885);
  s.bezierCurveTo(0.075, 0.885, 0.14, 0.92, 0.15, 1.0);
  s.lineTo(0.205, 0.99);
  s.bezierCurveTo(0.19, 0.885, 0.1, 0.835, 0, 0.835);
  s.bezierCurveTo(-0.1, 0.835, -0.19, 0.885, -0.205, 0.99);
  s.closePath();
  return s;
}

/** Lata de tinta com alça de arame e rótulo colorido. */
function inkCan(r, h, color, aniso) {
  const c = new THREE.Group();
  const tin = new THREE.MeshStandardMaterial({ color: 0xc5cad1, roughness: 0.3, metalness: 0.95 });
  const lidMat = new THREE.MeshStandardMaterial({ color: 0x9ba2ab, roughness: 0.36, metalness: 0.95 });
  mesh(new THREE.CylinderGeometry(r, r, h, 48), tin, 0, h / 2, 0, c);
  const rimGeo = new THREE.TorusGeometry(r - 0.004, 0.011, 8, 48);
  mesh(rimGeo, tin, 0, h, 0, c).rotation.x = Math.PI / 2;
  mesh(rimGeo, tin, 0, 0.011, 0, c).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(r - 0.018, r - 0.018, 0.012, 48), lidMat, 0, h - 0.002, 0, c);
  const label = mesh(
    new THREE.CylinderGeometry(r + 0.002, r + 0.002, h * 0.66, 48, 1, true),
    new THREE.MeshStandardMaterial({ map: toTexture(inkCanLabel(color), { anisotropy: aniso }), roughness: 0.45 }),
    0,
    h * 0.5,
    0,
    c,
  );
  label.rotation.y = Math.PI; // centro do rótulo de frente
  const bail = mesh(new THREE.TorusGeometry(r + 0.012, 0.007, 6, 40, Math.PI), tin, 0, h * 0.8, 0, c);
  bail.rotation.x = -1.2; // alça deitada para trás
  return c;
}

function makeScreenPrint(aniso) {
  const root = new THREE.Group();
  const g = new THREE.Group();
  g.scale.setScalar(1.1);
  root.add(g);

  /* tela: quadro de alumínio, malha com a emulsão azul e o dP vazado, tinta no fundo */
  const alu = new THREE.MeshStandardMaterial({ color: 0xb9c1cb, roughness: 0.3, metalness: 1 });
  const meshMat = new THREE.MeshStandardMaterial({
    map: toTexture(screenMeshTexture(), { anisotropy: aniso }),
    roughness: 0.75,
    side: THREE.DoubleSide,
  });
  const FW = 1.62;
  const T = 0.08;
  const FH = (FW - 2 * T) * 0.75 + 2 * T; // área da malha em 4:3, igual à textura
  const screen = new THREE.Group(); // origem na borda de baixo
  const bar = (w, h, x, y) => mesh(rb(w, h, T, 0.014, 2), alu, x, y, 0, screen);
  bar(FW, T, 0, T / 2);
  bar(FW, T, 0, FH - T / 2);
  bar(T, FH - 2 * T, -FW / 2 + T / 2, FH / 2);
  bar(T, FH - 2 * T, FW / 2 - T / 2, FH / 2);
  mesh(new THREE.PlaneGeometry(FW - 2 * T, FH - 2 * T), meshMat, 0, FH / 2, -T / 2 + 0.006, screen);
  const inkMat = new THREE.MeshPhysicalMaterial({ color: 0x2492c8, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.08 });
  const bead = mesh(new THREE.CapsuleGeometry(0.032, FW - 2 * T - 0.34, 6, 16), inkMat, -0.04, T + 0.03, -T / 2 + 0.04, screen);
  bead.rotation.z = Math.PI / 2;
  bead.scale.set(1, 1, 0.7);
  screen.rotation.x = -0.2; // encostada para trás

  const screenStand = new THREE.Group();
  screenStand.add(screen);
  // dois pés de apoio atrás do quadro (como um cavalete)
  screen.updateMatrix();
  for (const sx of [-1, 1]) {
    const top = new THREE.Vector3(sx * (FW / 2 - 0.2), FH - T, -T / 2).applyMatrix4(screen.matrix);
    rod(top, new THREE.Vector3(top.x, 0, top.z - 0.5), 0.016, alu, screenStand);
  }
  screenStand.position.set(-0.62, 0, -0.42);
  screenStand.rotation.y = 0.3;
  g.add(screenStand);

  /* camiseta branca num manequim de vitrine, com o dP estampado em ciano */
  const holder = new THREE.Group();
  const fabric = new THREE.MeshStandardMaterial({ color: 0xe6e7ea, roughness: 0.94 });
  const rib = new THREE.MeshStandardMaterial({ color: 0xcfd2d6, roughness: 0.96 });
  const standMat = new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: 0.38, metalness: 0.35 });
  const shirt = new THREE.Group();
  const D = 0.11;
  const BT = 0.05;
  const bodyGeo = new THREE.ExtrudeGeometry(shirtShape(), {
    depth: D,
    bevelEnabled: true,
    bevelThickness: BT,
    bevelSize: 0.03,
    bevelSegments: 5,
    curveSegments: 20,
  });
  bodyGeo.translate(0, 0, -D / 2);
  mesh(bodyGeo, fabric, 0, 0, 0, shirt);
  const front = D / 2 + BT;
  mesh(new THREE.ExtrudeGeometry(collarShape(), { depth: 0.014, bevelEnabled: false, curveSegments: 20 }), rib, 0, 0, front - 0.006, shirt);
  const printCanvas = markPrintTexture('#2492c8', 360);
  const PW = 0.5;
  mesh(
    new THREE.PlaneGeometry(PW, (PW * printCanvas.height) / printCanvas.width),
    new THREE.MeshStandardMaterial({
      map: toTexture(printCanvas, { anisotropy: aniso }),
      transparent: true,
      roughness: 0.8,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    0,
    0.57,
    front + 0.002,
    shirt,
  );
  const S = 1.16;
  const HEM = 0.46;
  shirt.scale.setScalar(S);
  shirt.position.y = HEM;
  holder.add(shirt);
  mesh(new THREE.CylinderGeometry(0.25, 0.29, 0.045, 48), standMat, 0, 0.0225, 0, holder);
  mesh(new THREE.CylinderGeometry(0.02, 0.02, HEM, 12), standMat, 0, 0.045 + (HEM - 0.045) / 2 + 0.02, 0, holder);
  mesh(new THREE.CylinderGeometry(0.056, 0.066, 0.2, 32), standMat, 0, HEM + S * 0.98, 0, holder);
  holder.position.set(0.62, 0, 0.1);
  holder.rotation.y = -0.28;
  g.add(holder);

  /* rodo: cabo de madeira e lâmina de poliuretano */
  const sq = new THREE.Group();
  mesh(rb(1.2, 0.2, 0.085, 0.038, 3), new THREE.MeshStandardMaterial({ color: 0xb98a58, roughness: 0.62 }), 0, 0.225, 0, sq);
  mesh(rb(1.2, 0.15, 0.028, 0.008, 2), new THREE.MeshStandardMaterial({ color: 0xf0c22e, roughness: 0.45 }), 0, 0.075, 0, sq);
  sq.position.set(-0.5, 0, 0.66);
  sq.rotation.y = 0.18;
  g.add(sq);

  /* latas de tinta (ciano e magenta, as cores da marca) */
  const can1 = inkCan(0.25, 0.34, '#2492c8', aniso);
  can1.position.set(1.32, 0, 0.84);
  can1.rotation.y = -0.35;
  g.add(can1);
  const can2 = inkCan(0.19, 0.27, '#c9559c', aniso);
  can2.position.set(1.62, 0, 0.28);
  can2.rotation.y = -0.6;
  g.add(can2);

  return { group: root, height: 2.05, radius: 2.0 };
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
   Assistência técnica: o mecanismo de impressão aberto na bancada
   (carro com os cartuchos correndo no eixo, correia, motor, cabo flat)
   e as ferramentas do conserto
   --------------------------------------------------------- */
/** Correia dentada: laço plano em volta de duas polias (no plano xy, largura em z). */
function beltGeometry(L, R, t, w) {
  const loop = (r) => {
    const p = new THREE.Shape();
    p.absarc(L / 2, 0, r, -Math.PI / 2, Math.PI / 2, false);
    p.absarc(-L / 2, 0, r, Math.PI / 2, Math.PI * 1.5, false);
    p.closePath();
    return p;
  };
  const outer = loop(R + t / 2);
  outer.holes.push(loop(R - t / 2));
  const geo = new THREE.ExtrudeGeometry(outer, { depth: w, bevelEnabled: false, curveSegments: 20 });
  geo.translate(0, 0, -w / 2);
  return geo;
}

/** Cabo flat que liga o carro à placa: dobra em U que acompanha o carro. */
function flatCable(mat, { y, w, za, zb, xf, len }) {
  const segA = 4;
  const segC = 16;
  const segB = 4;
  const n = segA + segC + 1 + segB;
  const pos = new Float32Array(n * 6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const idx = [];
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, mat);
  const rr = (za - zb) / 2;
  const zm = (za + zb) / 2;
  const put = (i, x, z) => {
    pos.set([x, y - w / 2, z, x, y + w / 2, z], i * 6);
  };
  m.userData.set = (xc) => {
    // comprimento fixo: a dobra anda metade do que o carro anda
    const xFold = (len - Math.PI * rr + xc + xf) / 2;
    let i = 0;
    for (let k = 0; k < segA; k++) put(i++, xc + ((xFold - xc) * k) / segA, za);
    for (let k = 0; k <= segC; k++) {
      const a = (k / segC) * Math.PI;
      put(i++, xFold + rr * Math.sin(a), zm + rr * Math.cos(a));
    }
    for (let k = 1; k <= segB; k++) put(i++, xFold + ((xf - xFold) * k) / segB, zb);
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };
  return m;
}

/** Engrenagem centrada no próprio eixo (z). */
function gear(r, teeth, depth, mat) {
  const geo = gearGeometry(r, teeth, depth);
  geo.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geo, mat);
}

function screwdriver(handleMat, gripMat, steel) {
  const s = new THREE.Group();
  const prof = [
    [0, 0],
    [0.045, 0.002],
    [0.068, 0.025],
    [0.078, 0.07],
    [0.08, 0.3],
    [0.07, 0.37],
    [0.048, 0.41],
    [0.032, 0.43],
    [0, 0.43],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  mesh(new THREE.LatheGeometry(prof, 40), handleMat, 0, 0, 0, s);
  mesh(ribbedCylinder(0.0815, 0.17, 24), gripMat, 0, 0.2, 0, s);
  mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.56, 16), steel, 0, 0.71, 0, s);
  mesh(new THREE.CylinderGeometry(0.003, 0.016, 0.06, 4), steel, 0, 1.02, 0, s); // ponta Phillips
  return s;
}

function wrench(mat) {
  const w = new THREE.Group();
  const head = (R, half, angle, x) => {
    const s = new THREE.Shape();
    const a0 = Math.asin(half / R);
    s.moveTo(Math.sqrt(R * R - half * half), half);
    s.absarc(0, 0, R, a0, Math.PI * 2 - a0, false);
    s.lineTo(-0.15 * R, -half);
    s.lineTo(-0.15 * R, half);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, curveSegments: 24 });
    const m = mesh(geo, mat, x, 0, 0, w);
    m.rotation.z = angle;
  };
  head(0.1, 0.042, 0.26, 0.34);
  head(0.082, 0.034, Math.PI - 0.26, -0.33);
  const hs = new THREE.Shape();
  hs.absarc(0.3, 0, 0.032, -Math.PI / 2, Math.PI / 2, false);
  hs.absarc(-0.3, 0, 0.032, Math.PI / 2, Math.PI * 1.5, false);
  hs.closePath();
  mesh(new THREE.ExtrudeGeometry(hs, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }), mat, 0, 0, 0, w);
  w.rotation.x = -Math.PI / 2; // deitada na bancada
  w.position.y = 0.004;
  return w;
}

/** Multímetro amarelo apoiado no suporte, com as pontas de prova na bancada. */
function multimeter(parent) {
  const m = new THREE.Group();
  const W = 0.46;
  const H = 0.74;
  const D = 0.12;
  const body = new THREE.Group(); // origem na borda de baixo
  mesh(rb(W, H, D, 0.05, 3), new THREE.MeshStandardMaterial({ color: 0xf0c22e, roughness: 0.55 }), 0, H / 2, 0, body);
  const FW = 0.36;
  const FH = (FW * 480) / 300;
  mesh(
    new THREE.PlaneGeometry(FW, FH),
    new THREE.MeshStandardMaterial({ map: toTexture(multimeterFace(), { anisotropy: 4 }), roughness: 0.4 }),
    0,
    H / 2,
    D / 2 + 0.002,
    body,
  );
  // botão do seletor (o centro do seletor fica 290/480 abaixo do topo do painel)
  const dialY = H / 2 + FH * (0.5 - 290 / 480);
  const knob = mesh(new THREE.CylinderGeometry(0.068, 0.074, 0.035, 32).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.45 }), 0, dialY, D / 2 + 0.018, body);
  mesh(rb(0.016, 0.1, 0.012, 0.005, 2), new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.5 }), 0, 0.02, 0.022, knob).rotation.z = 0.7;
  body.rotation.x = -0.32; // apoiado para trás no suporte
  m.add(body);
  body.updateMatrix();

  // pontas de prova: fio saindo dos bornes e deitando na bancada
  const jackY = H / 2 + FH * (0.5 - 438 / 480);
  const leads = [
    [(FW * 70) / 300 - FW / 2, 0xd8403a, new THREE.Vector3(-0.62, 0, 0.58)],
    [0, 0x15171a, new THREE.Vector3(-0.46, 0, 0.74)],
  ];
  leads.forEach(([jx, col, tip]) => {
    const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 });
    const a = new THREE.Vector3(jx, jackY, D / 2 + 0.01).applyMatrix4(body.matrix);
    const curve = new THREE.CatmullRomCurve3([
      a,
      a.clone().add(new THREE.Vector3(0, -0.02, 0.1)),
      new THREE.Vector3(a.x - 0.04, 0.02, a.z + 0.3),
      new THREE.Vector3((a.x + tip.x) / 2, 0.02, (a.z + tip.z) / 2 + 0.18),
      new THREE.Vector3(tip.x + 0.16, 0.02, tip.z + 0.05),
    ]);
    mesh(new THREE.TubeGeometry(curve, 48, 0.012, 8, false), mat, 0, 0, 0, m);
    // corpo da ponta de prova e a agulha de metal
    const end = curve.getPoint(1);
    const dir = new THREE.Vector3().subVectors(tip.clone().setY(0.022), end).normalize();
    const probe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.2, 16), mat);
    probe.position.copy(end).addScaledVector(dir, 0.1).setY(0.024);
    probe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    m.add(probe);
    const needle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.006, 0.09, 8),
      new THREE.MeshStandardMaterial({ color: 0xd9dee4, roughness: 0.25, metalness: 1 }),
    );
    needle.position.copy(end).addScaledVector(dir, 0.245).setY(0.024);
    needle.quaternion.copy(probe.quaternion);
    m.add(needle);
  });
  parent.add(m);
  return m;
}

function makeService(aniso) {
  const g = new THREE.Group();
  const base = new THREE.MeshStandardMaterial({ color: 0x2a2e34, roughness: 0.7 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xa7adb5, roughness: 0.55, metalness: 0.45 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.26, metalness: 1 });
  const carMat = new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.45 });
  const pom = new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.5 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 0.8 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0xe6e0cc, roughness: 0.55, side: THREE.DoubleSide });
  const motorMat = new THREE.MeshStandardMaterial({ color: 0xbcc2c9, roughness: 0.35, metalness: 0.9 });

  /* mecanismo de impressão aberto: base, suportes laterais, eixo-guia, carro, correia e motor */
  const mech = new THREE.Group();
  mesh(rb(2.5, 0.16, 0.95, 0.05, 3), base, 0, 0.08, 0, mech);
  for (const sx of [-1, 1]) mesh(rb(0.1, 0.84, 0.66, 0.02, 2), frameMat, sx * 1.16, 0.58, -0.13, mech);
  mesh(rb(2.22, 0.44, 0.05, 0.012, 2), frameMat, 0, 0.77, -0.43, mech);
  const rail = mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.32, 24), steel, 0, 0.56, 0.15, mech);
  rail.rotation.z = Math.PI / 2;

  // carro de impressão com os dois cartuchos (corre no eixo)
  const car = new THREE.Group();
  mesh(rb(0.88, 0.22, 0.42, 0.04, 3), carMat, 0, 0.61, -0.01, car);
  mesh(rb(0.88, 0.12, 0.13, 0.04, 3), carMat, 0, 0.56, 0.15, car);
  mesh(rb(0.88, 0.46, 0.06, 0.02, 2), carMat, 0, 0.75, -0.23, car);
  mesh(rb(0.12, 0.07, 0.08, 0.02, 2), carMat, 0, 0.755, -0.29, car);
  const cb = inkCartridge('black', aniso);
  cb.scale.setScalar(0.4);
  cb.position.set(-0.21, 0.6, -0.01);
  car.add(cb);
  const cc = inkCartridge('color', aniso);
  cc.scale.setScalar(0.4);
  cc.position.set(0.21, 0.6, -0.01);
  car.add(cc);
  mech.add(car);

  mesh(beltGeometry(1.96, 0.055, 0.012, 0.05), beltMat, 0, 0.7, -0.33, mech);
  const pulleys = [-1, 1].map((sx) => {
    const p = new THREE.Group();
    p.add(gear(0.05, 16, 0.05, pom));
    for (const z of [-0.03, 0.03]) mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.008, 28).rotateX(Math.PI / 2), pom, 0, 0, z, p);
    mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 12).rotateX(Math.PI / 2), beltMat, 0.04, 0, 0.037, p);
    p.position.set(sx * 0.98, 0.7, -0.33);
    mech.add(p);
    return p;
  });
  mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 36).rotateX(Math.PI / 2), motorMat, 0.98, 0.7, -0.58, mech);
  mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 36).rotateX(Math.PI / 2), base, 0.98, 0.7, -0.7, mech);
  mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 12).rotateX(Math.PI / 2), steel, 0.98, 0.7, -0.4, mech);

  // cabo flat do carro até a placa (a dobra acompanha o carro)
  const cable = flatCable(cableMat, { y: 0.9, w: 0.08, za: -0.285, zb: -0.385, xf: -0.35, len: 2.05 });
  cable.userData.set(0);
  mech.add(cable);
  mesh(rb(0.08, 0.12, 0.02, 0.008, 2), frameMat, -0.35, 0.9, -0.395, mech);

  mech.scale.setScalar(1.2);
  mech.position.z = -0.3;
  g.add(mech);

  /* bancada: chave Phillips cruzada sobre a chave de boca, multímetro e engrenagens */
  const wr = new THREE.Group();
  const w = wrench(new THREE.MeshStandardMaterial({ color: 0xc9ced5, roughness: 0.38, metalness: 0.8 }));
  w.scale.setScalar(1.3);
  w.position.y = 0.005;
  wr.add(w);
  wr.position.set(-0.6, 0, 1.0);
  wr.rotation.y = 0.55;
  g.add(wr);

  const sd = screwdriver(
    new THREE.MeshStandardMaterial({ color: 0x2492c8, roughness: 0.38 }),
    new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.7 }),
    steel,
  );
  sd.scale.setScalar(1.2);
  sd.rotation.z = -Math.PI / 2 - 0.035; // deitada, com a haste apoiada na chave de boca
  sd.position.y = 0.096;
  const sdWrap = new THREE.Group();
  sdWrap.add(sd);
  sdWrap.position.set(-1.25, 0, 0.62);
  sdWrap.rotation.y = -0.55;
  g.add(sdWrap);

  const meter = multimeter(g);
  meter.position.set(1.3, 0, 0.6);
  meter.rotation.y = -0.32;

  const g1 = gear(0.22, 24, 0.06, pom);
  g1.position.set(0.42, 0.215, 0.31);
  g1.rotation.set(-0.38, 0.12, 0);
  g.add(g1);
  const g2 = gear(0.12, 14, 0.05, pom);
  g2.position.set(0.2, 0.025, 1.2);
  g2.rotation.x = -Math.PI / 2;
  g.add(g2);

  // o carro corre de um lado para o outro, como numa impressão de teste
  const update = (t) => {
    const xc = 0.5 * Math.sin(t * 0.8);
    car.position.x = xc;
    cable.userData.set(xc);
    pulleys.forEach((p) => {
      p.rotation.z = -xc / 0.055;
    });
  };

  return { group: g, height: 1.45, radius: 1.85, update };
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
    assistencia: () => makeService(anisotropy),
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
