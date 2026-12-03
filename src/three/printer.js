import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/**
 * Impressora multifuncional modelada com geometria procedural.
 * Unidade ≈ 10 cm. Frente voltada para +Z, base em y = 0.
 */
export const P = {
  W: 4.4,
  BH: 1.18,
  D: 3.1,
  FEET: 0.06,
  FRONT: 1.55,
  SLOT_Y: 0.6,
  TRAY_Y: 0.48,
  TRAY_TOP: 0.5025,
  TRAY_LEN: 2.62,
  PAPER_W: 2.06,
  PAPER_L: 2.92,
  PAPER_OUT: 2.36,
};

const rb = (w, h, d, r, s = 4) => new RoundedBoxGeometry(w, h, d, s, r);

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const INK_COLORS = [0x19c3f2, 0xff3d8b, 0xffd23f, 0x2b3038];

export function createPrinterMaterials() {
  return {
    body: new THREE.MeshPhysicalMaterial({
      color: 0x1f2023,
      roughness: 0.48,
      metalness: 0.12,
      clearcoat: 0.35,
      clearcoatRoughness: 0.45,
    }),
    dark: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.62, metalness: 0.1 }),
    lid: new THREE.MeshPhysicalMaterial({
      color: 0x0a0a0b,
      roughness: 0.3,
      metalness: 0.05,
      clearcoat: 1,
      // verniz menos espelhado: o contraluz vira um filete suave na borda, não um risco estourado
      clearcoatRoughness: 0.2,
    }),
    panel: new THREE.MeshPhysicalMaterial({
      color: 0x0f1012,
      roughness: 0.24,
      metalness: 0.1,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
    }),
    trim: new THREE.MeshStandardMaterial({ color: 0xaab4c2, roughness: 0.28, metalness: 1 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x040506, roughness: 0.95 }),
    tray: new THREE.MeshPhysicalMaterial({
      color: 0x1b1c1f,
      roughness: 0.36,
      metalness: 0.1,
      clearcoat: 0.6,
      clearcoatRoughness: 0.2,
    }),
    smoke: new THREE.MeshPhysicalMaterial({
      color: 0x121416,
      roughness: 0.05,
      metalness: 0,
      transparent: true,
      opacity: 0.34,
      clearcoat: 1,
      depthWrite: false,
    }),
    slot: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    // papel um pouco abaixo do branco puro: sob a luz do estúdio ele não "estoura" e a impressão continua legível
    paper: new THREE.MeshStandardMaterial({
      color: 0xb4b6b9,
      roughness: 0.86,
      metalness: 0,
      envMapIntensity: 0.55,
      side: THREE.DoubleSide,
    }),
    sheet: new THREE.MeshStandardMaterial({ color: 0xb3b6ba, roughness: 0.85, envMapIntensity: 0.6 }),
    stack: new THREE.MeshStandardMaterial({ color: 0xa3a7ac, roughness: 0.9, envMapIntensity: 0.6 }),
    button: new THREE.MeshPhysicalMaterial({ color: 0x17181b, roughness: 0.3, clearcoat: 0.8 }),
    screen: new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }),
    led: new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }),
    strip: new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }),
    head: new THREE.MeshBasicMaterial({
      color: 0x000000,
      toneMapped: false,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x0f1418,
      roughness: 0.04,
      metalness: 0,
      clearcoat: 1,
    }),
    pad: new THREE.MeshStandardMaterial({ color: 0xd8dde4, roughness: 0.85 }),
    brand: new THREE.MeshStandardMaterial({
      color: 0xc4cfdb,
      roughness: 0.35,
      metalness: 0.75,
      transparent: true,
      depthWrite: false,
    }),
  };
}

export function buildPrinter(opts = {}) {
  const M = opts.materials || createPrinterMaterials();
  if (opts.paperMap) M.paper.map = opts.paperMap;
  if (opts.screenMap) M.screen.map = opts.screenMap;
  if (opts.brandMap) M.brand.map = opts.brandMap;

  const root = new THREE.Group();
  root.name = 'printer';
  const refs = {};

  const add = (geo, mat, x, y, z, parent = root, { cast = true, receive = true } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent.add(m);
    return m;
  };

  /* ---------- corpo ---------- */
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      add(rb(0.42, 0.07, 0.42, 0.03, 2), M.rubber, sx * 1.7, 0.035, sz * 1.1, root, { receive: false });
    }
  }
  add(rb(P.W, P.BH, P.D, 0.16, 6), M.body, 0, P.FEET + P.BH / 2, 0);

  // leito do scanner (junta escura entre corpo e tampa) + vidro
  add(new THREE.BoxGeometry(P.W - 0.18, 0.05, 2.62), M.dark, 0, 1.255, -0.16, root, { cast: false });
  const glass = add(new THREE.PlaneGeometry(3.7, 2.2), M.glass, 0, 1.2815, -0.22, root, { cast: false });
  glass.rotation.x = -Math.PI / 2;
  const ruler = add(new THREE.PlaneGeometry(3.7, 0.1), M.pad, 0, 1.2818, -1.38, root, { cast: false });
  ruler.rotation.x = -Math.PI / 2;

  /* ---------- tampa do scanner (articulada atrás) ---------- */
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 1.28, -1.45);
  root.add(lidPivot);
  const LID_D = 2.57;
  add(rb(P.W - 0.06, 0.26, LID_D, 0.1, 5), M.lid, 0, 0.13, LID_D / 2, lidPivot);
  const pad = add(new THREE.PlaneGeometry(P.W - 0.5, LID_D - 0.35), M.pad, 0, -0.002, LID_D / 2, lidPivot, {
    cast: false,
  });
  pad.rotation.x = Math.PI / 2;
  if (M.brand.map) {
    const logo = add(new THREE.PlaneGeometry(1.3, 0.244), M.brand, -1.22, 0.2608, LID_D - 0.34, lidPivot, {
      cast: false,
      receive: false,
    });
    logo.rotation.x = -Math.PI / 2;
  }
  refs.lidPivot = lidPivot;

  /* ---------- painel de controle (frente, sobre o corpo) ---------- */
  const panel = new THREE.Group();
  panel.position.set(-1.08, 1.262, 1.335);
  panel.rotation.x = 0.3;
  root.add(panel);
  add(rb(1.86, 0.09, 0.38, 0.035, 3), M.panel, 0, 0, 0, panel);
  const screen = add(new THREE.PlaneGeometry(0.62, 0.34875), M.screen, -0.5, 0.0462, 0, panel, {
    cast: false,
    receive: false,
  });
  screen.rotation.x = -Math.PI / 2;
  refs.screen = screen;
  for (let i = 0; i < 3; i++) {
    add(new THREE.CylinderGeometry(0.045, 0.048, 0.03, 24), M.button, 0.04 + i * 0.19, 0.055, 0, panel, {
      receive: false,
    });
  }
  add(new THREE.CylinderGeometry(0.058, 0.062, 0.03, 32), M.button, 0.66, 0.055, 0, panel, { receive: false });
  const ring = add(new THREE.TorusGeometry(0.066, 0.0075, 8, 48), M.led, 0.66, 0.0695, 0, panel, {
    cast: false,
    receive: false,
  });
  ring.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 2; i++) {
    add(new THREE.SphereGeometry(0.014, 12, 8), M.led, 0.81 + i * 0.06, 0.05, -0.1, panel, {
      cast: false,
      receive: false,
    });
  }

  /* ---------- frente ---------- */
  if (M.brand.map) {
    add(new THREE.PlaneGeometry(0.86, 0.161), M.brand, -1.28, 0.95, P.FRONT + 0.002, root, {
      cast: false,
      receive: false,
    });
  }
  // lábio sobre a saída de papel + fita de LED por baixo
  add(rb(3.12, 0.065, 0.16, 0.028, 2), M.lid, 0, 0.71, P.FRONT + 0.03);
  add(new THREE.BoxGeometry(2.86, 0.012, 0.02), M.strip, 0, 0.674, P.FRONT + 0.075, root, {
    cast: false,
    receive: false,
  });
  // abertura (fenda escura)
  add(new THREE.PlaneGeometry(2.98, 0.17), M.slot, 0, 0.6, P.FRONT + 0.0015, root, { cast: false, receive: false });
  // carro de impressão visível pela fenda
  const head = add(new THREE.PlaneGeometry(0.32, 0.034), M.head, 0, 0.632, P.FRONT + 0.003, root, {
    cast: false,
    receive: false,
  });
  refs.head = head;
  // gaveta de papel
  add(rb(3.4, 0.28, 0.05, 0.02, 2), M.body, -0.1, 0.27, P.FRONT + 0.005);
  add(new THREE.BoxGeometry(0.62, 0.024, 0.012), M.dark, -0.1, 0.385, P.FRONT + 0.032, root, { cast: false });

  /* ---------- bandeja de saída (desliza para fora) ---------- */
  const tray = new THREE.Group();
  root.add(tray);
  add(rb(2.5, 0.045, P.TRAY_LEN, 0.02, 2), M.tray, 0, P.TRAY_Y, 0, tray);
  add(rb(2.5, 0.1, 0.05, 0.02, 2), M.tray, 0, P.TRAY_Y + 0.03, P.TRAY_LEN / 2 - 0.025, tray);
  refs.tray = tray;
  const TRAY_IN = P.FRONT - P.TRAY_LEN / 2 + 0.03;
  const TRAY_OUT = P.FRONT + P.TRAY_LEN / 2 - 0.14;
  const setTray = (t) => {
    tray.position.z = TRAY_IN + (TRAY_OUT - TRAY_IN) * t;
  };

  /* ---------- folha impressa (deformada a cada quadro) ---------- */
  const paperGeo = new THREE.PlaneGeometry(P.PAPER_W, P.PAPER_L, 6, 72);
  const count = paperGeo.attributes.position.count;
  const baseX = new Float32Array(count);
  const baseV = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    baseX[i] = paperGeo.attributes.position.getX(i);
    baseV[i] = paperGeo.attributes.uv.getY(i);
  }
  const paper = new THREE.Mesh(paperGeo, M.paper);
  paper.receiveShadow = true;
  paper.frustumCulled = false;
  paper.visible = false;
  root.add(paper);
  refs.paper = paper;

  const SLOT_Z = P.FRONT + 0.004;
  const REST_Y = P.TRAY_TOP + 0.012;
  let lastEmerged = -1;
  const updatePaper = (emerged) => {
    if (Math.abs(emerged - lastEmerged) < 1e-5) return;
    lastEmerged = emerged;
    paper.visible = emerged > 0.001;
    if (!paper.visible) return;
    const pos = paperGeo.attributes.position;
    for (let i = 0; i < count; i++) {
      const x = baseX[i];
      const s = emerged - baseV[i] * P.PAPER_L;
      let y = P.SLOT_Y;
      let z = SLOT_Z + s;
      if (s > 0) {
        const k = smooth(0, 0.8, s);
        const u = (2 * x) / P.PAPER_W;
        y = P.SLOT_Y + (REST_Y - P.SLOT_Y) * k + 0.016 * (1 - u * u) * k;
      }
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
    paperGeo.computeVertexNormals();
  };

  /* ---------- alimentador traseiro com pilha de papel ---------- */
  const rear = new THREE.Group();
  rear.position.set(0, 1.27, -1.5);
  rear.rotation.x = -0.36;
  root.add(rear);
  add(rb(2.62, 1.5, 0.045, 0.02, 2), M.tray, 0, 0.75, 0, rear);
  add(rb(2.2, 0.6, 0.035, 0.017, 2), M.tray, 0, 1.74, -0.012, rear);
  add(new THREE.BoxGeometry(P.PAPER_W, 1.62, 0.07), M.stack, 0, 0.56, 0.06, rear);
  const feed = add(new THREE.PlaneGeometry(P.PAPER_W, 1.62), M.sheet, 0, 0.56, 0.0965, rear, { cast: false });
  add(rb(2.84, 0.1, 0.22, 0.04, 2), M.body, 0, 0, 0.03, rear);
  for (const sx of [-1, 1]) {
    add(rb(0.05, 0.42, 0.14, 0.015, 2), M.tray, sx * (P.PAPER_W / 2 + 0.045), 0.24, 0.07, rear);
  }
  refs.feed = feed;
  const setFeed = (t) => {
    feed.position.y = 0.56 - t * 1.45;
    feed.visible = t < 0.995;
  };

  /* ---------- tanques de tinta CMYK (lateral direita) ---------- */
  const tank = new THREE.Group();
  tank.position.set(P.W / 2 + 0.24, 0, 1.0);
  root.add(tank);
  add(rb(0.62, 0.96, 1.04, 0.07, 4), M.body, 0, 0.54, 0, tank);
  add(new THREE.PlaneGeometry(0.5, 0.7), M.dark, 0, 0.55, 0.5215, tank, { cast: false });
  const fills = [0.78, 0.62, 0.7, 0.86];
  refs.inkMaterials = [];
  INK_COLORS.forEach((c, i) => {
    const h = 0.58 * fills[i];
    const mat = new THREE.MeshStandardMaterial({
      color: c,
      emissive: c,
      emissiveIntensity: i === 3 ? 0.08 : 0.5,
      roughness: 0.25,
    });
    refs.inkMaterials.push(mat);
    add(new THREE.BoxGeometry(0.08, h, 0.016), mat, -0.165 + i * 0.11, 0.26 + h / 2, 0.532, tank, {
      cast: false,
      receive: false,
    });
    add(new THREE.CylinderGeometry(0.038, 0.04, 0.04, 16), mat, -0.165 + i * 0.11, 1.04, 0.05, tank, {
      receive: false,
    });
  });
  add(new THREE.BoxGeometry(0.46, 0.006, 0.004), M.trim, 0, 0.84, 0.546, tank, { cast: false, receive: false });
  add(new THREE.BoxGeometry(0.46, 0.006, 0.004), M.trim, 0, 0.3, 0.546, tank, { cast: false, receive: false });
  add(new THREE.PlaneGeometry(0.5, 0.7), M.smoke, 0, 0.55, 0.55, tank, { cast: false, receive: false });

  /* ---------- ventilação lateral ---------- */
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      add(new THREE.BoxGeometry(0.012, 0.026, 1.05), M.dark, sx * (P.W / 2 + 0.001), 0.4 + i * 0.075, -0.6, root, {
        cast: false,
      });
    }
  }

  setTray(opts.trayOut ?? 0);
  setFeed(0);

  return {
    root,
    refs,
    materials: M,
    setTray,
    setFeed,
    updatePaper,
    setLid: (t) => {
      lidPivot.rotation.x = -0.95 * t;
    },
  };
}
