import * as THREE from 'three';

export const FONT_DISPLAY = '"Manrope Variable", "Manrope", system-ui, sans-serif';
export const FONT_MONO = FONT_DISPLAY;

/* ---------------------------------------------------------
   Monograma "dP" da loja (logo oficial, vetorizado) para usar nas texturas 3D
   --------------------------------------------------------- */
let LOGO = null; // dP completo: borda preta + branco
let LOGO_W = null; // só as partes brancas (para tingir, ex.: estêncil da serigrafia)
let logoPromise = null;
let LOGO_ASPECT = 1552 / 1060;

const loadImg = (name) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `${import.meta.env.BASE_URL}${name}`;
  });

/** Carrega o monograma uma vez; resolve com a imagem (ou null se falhar). */
export function loadLogo() {
  if (!logoPromise) {
    logoPromise = Promise.all([loadImg('dp-mark.svg'), loadImg('dp-mark-white.svg')]).then(([full, whiteOnly]) => {
      LOGO = full;
      LOGO_W = whiteOnly;
      if (full && full.naturalWidth && full.naturalHeight) LOGO_ASPECT = full.naturalWidth / full.naturalHeight;
      return full;
    });
  }
  return logoPromise;
}

/** Desenha o dP com altura h (opcionalmente numa cor só). Devolve a largura usada, ou 0. */
function drawLogo(g, x, y, h, { tint = null } = {}) {
  const src = tint ? LOGO_W || LOGO : LOGO;
  if (!src) return 0;
  const w = h * LOGO_ASPECT;
  if (!tint) {
    g.drawImage(src, x, y, w, h);
    return w;
  }
  const off = makeCanvas(Math.ceil(w), Math.ceil(h));
  const o = off.getContext('2d');
  o.drawImage(src, 0, 0, w, h);
  o.globalCompositeOperation = 'source-in';
  o.fillStyle = tint;
  o.fillRect(0, 0, off.width, off.height);
  g.drawImage(off, x, y);
  return w;
}

export const INK = {
  c: '#00a9e6',
  m: '#ec2a7f',
  y: '#ffd21f',
  k: '#121417',
};

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function toTexture(canvas, { anisotropy = 4, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

/** Gradiente radial em textura (sombras de contato, brilhos). */
export function radialTexture(stops, size = 256) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) grd.addColorStop(o, col);
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return toTexture(c, { anisotropy: 1 });
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function setSpacing(g, px) {
  if ('letterSpacing' in g) g.letterSpacing = `${px}px`;
}

/** Marca Desk Print (impressora + folha) desenhada em canvas. */
function drawMark(g, x, y, s, { stroke = '#eef3f8', paper = '#4aa8d8', lw = 2 } = {}) {
  const k = s / 32;
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.lineWidth = lw;
  g.strokeStyle = stroke;
  roundRect(g, 3, 6.5, 26, 14, 4);
  g.stroke();
  g.beginPath();
  g.moveTo(8, 14.5);
  g.lineTo(24, 14.5);
  g.lineCap = 'round';
  g.stroke();
  g.fillStyle = paper;
  roundRect(g, 10.5, 14.5, 11, 13.1, 1.6);
  g.fill();
  g.restore();
}

/* ---------------------------------------------------------
   Retícula (halftone) — pontos em ângulo, misturados em multiply
   --------------------------------------------------------- */
function halftone(g, { cx, cy, radius, angle, spacing, maxR, color, falloff }) {
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = color;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const n = Math.ceil((radius * 1.5) / spacing);
  g.beginPath();
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const lx = i * spacing;
      const ly = j * spacing;
      const x = cx + lx * cos - ly * sin;
      const y = cy + lx * sin + ly * cos;
      const v = falloff(x, y);
      if (v <= 0.02) continue;
      const r = maxR * Math.min(1, v);
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, Math.PI * 2);
    }
  }
  g.fill();
  g.restore();
}

/** Página de teste impressa que sai da impressora (scale < 1: textura menor, mesmo desenho). */
export function drawPaper(canvas, scale = 1) {
  const W = 1024;
  const H = 1448;
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const g = canvas.getContext('2d');
  g.setTransform(scale, 0, 0, scale, 0, 0);
  const M = 88;

  g.fillStyle = '#f5f7f9';
  g.fillRect(0, 0, W, H);

  // marcas de corte
  g.strokeStyle = '#15181c';
  g.lineWidth = 2;
  const cm = 36;
  const off = 30;
  const corners = [
    [off, off, 1, 1],
    [W - off, off, -1, 1],
    [off, H - off, 1, -1],
    [W - off, H - off, -1, -1],
  ];
  g.beginPath();
  for (const [x, y, sx, sy] of corners) {
    g.moveTo(x + sx * 18, y);
    g.lineTo(x + sx * (18 + cm), y);
    g.moveTo(x, y + sy * 18);
    g.lineTo(x, y + sy * (18 + cm));
  }
  g.stroke();

  // alvos de registro
  for (const y of [44, H - 44]) {
    g.beginPath();
    g.arc(W / 2, y, 12, 0, Math.PI * 2);
    g.moveTo(W / 2 - 22, y);
    g.lineTo(W / 2 + 22, y);
    g.moveTo(W / 2, y - 22);
    g.lineTo(W / 2, y + 22);
    g.stroke();
  }

  // cabeçalho: o logo da loja (ou a marca provisória, se o logo ainda não carregou)
  g.textBaseline = 'alphabetic';
  if (!drawLogo(g, M - 6, 78, 116)) {
    drawMark(g, M - 4, 112, 72, { stroke: '#0b0f14', paper: INK.c, lw: 2.4 });
    g.fillStyle = '#0b0f14';
    g.font = `800 64px ${FONT_DISPLAY}`;
    setSpacing(g, -1);
    g.fillText('DESK PRINT', M + 86, 172);
    setSpacing(g, 0);
  }

  g.font = `500 20px ${FONT_MONO}`;
  g.fillStyle = '#5b6573';
  g.textAlign = 'right';
  g.fillText('ATIBAIA · SP', W - M, 140);
  g.fillText('FOLHA 01/01', W - M, 170);
  g.textAlign = 'left';

  g.fillStyle = '#0b0f14';
  g.fillRect(M, 210, W - 2 * M, 2);
  g.font = `500 20px ${FONT_MONO}`;
  g.fillStyle = '#4b5563';
  setSpacing(g, 3);
  g.fillText('CARTUCHOS · TONERS · TINTAS · SERIGRAFIA', M, 252);
  setSpacing(g, 0);

  // composição em retícula CMYK
  const cx = W / 2;
  const cy = 610;
  const R = 300;
  halftone(g, {
    cx,
    cy,
    radius: R,
    angle: (15 * Math.PI) / 180,
    spacing: 17,
    maxR: 8.6,
    color: INK.c,
    falloff: (x, y) => {
      const d = Math.hypot(x - cx, y - cy) / R;
      if (d > 1) return 0;
      return (1 - d * d) * (0.35 + 0.75 * (1 - (y - (cy - R)) / (2 * R)));
    },
  });
  halftone(g, {
    cx: cx + 70,
    cy: cy + 70,
    radius: 230,
    angle: (75 * Math.PI) / 180,
    spacing: 17,
    maxR: 7.8,
    color: INK.m,
    falloff: (x, y) => {
      const d = Math.hypot(x - (cx + 70), y - (cy + 70)) / 230;
      if (d > 1) return 0;
      return (1 - d) * (0.25 + 0.8 * ((x - cx + 160) / 460));
    },
  });
  halftone(g, {
    cx: cx - 90,
    cy: cy + 110,
    radius: 190,
    angle: 0,
    spacing: 15,
    maxR: 6.6,
    color: INK.y,
    falloff: (x, y) => {
      const d = Math.hypot(x - (cx - 90), y - (cy + 110)) / 190;
      return d > 1 ? 0 : 1 - d;
    },
  });
  // anel e mira (preto)
  g.strokeStyle = '#121417';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cx, cy, R + 24, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([4, 10]);
  g.beginPath();
  g.arc(cx, cy, R + 44, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);

  // título impresso
  g.fillStyle = '#0b0f14';
  g.font = `600 56px ${FONT_DISPLAY}`;
  setSpacing(g, -1.5);
  g.fillText('Impressão de qualidade.', M, 1046);
  g.fillStyle = '#5c6878';
  g.fillText('Tecnologia que faz acontecer.', M, 1112);
  setSpacing(g, 0);

  // linhas de "texto"
  g.fillStyle = '#cfd5dc';
  [760, 700, 540].forEach((w, i) => {
    roundRect(g, M, 1150 + i * 26, w, 10, 5);
    g.fill();
  });

  // barra de cores
  const inks = [INK.c, INK.m, INK.y, INK.k];
  const tints = [1, 0.7, 0.4, 0.15];
  const pw = 50;
  const ph = 44;
  let x = M;
  const y = 1268;
  for (const ink of inks) {
    for (const t of tints) {
      g.globalAlpha = t;
      g.fillStyle = ink;
      g.fillRect(x, y, pw, ph);
      g.globalAlpha = 1;
      x += pw + 4;
    }
    x += 6;
  }
  g.font = `600 16px ${FONT_MONO}`;
  g.fillStyle = '#5b6573';
  ['C', 'M', 'Y', 'K'].forEach((l, i) => g.fillText(l, M + i * (4 * (pw + 4) + 6) + 2, y + ph + 26));

  g.font = `500 16px ${FONT_MONO}`;
  g.fillStyle = '#6b7380';
  setSpacing(g, 2);
  g.fillText('DESK PRINT CARTUCHOS — RUA JOSÉ ALVIM, 456 — CENTRO — ATIBAIA/SP', M, 1388);
  setSpacing(g, 0);
  return canvas;
}

/* ---------------------------------------------------------
   Tela do painel da impressora
   --------------------------------------------------------- */
export const SCREEN_W = 512;
export const SCREEN_H = 288;

export function drawScreen(canvas, mode, progress = 0) {
  const g = canvas.getContext('2d');
  const W = SCREEN_W;
  const H = SCREEN_H;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#01050b';
  g.fillRect(0, 0, W, H);
  if (mode === 'off') return;

  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#08203d');
  bg.addColorStop(1, '#030d1a');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  g.textBaseline = 'alphabetic';
  if (mode === 'boot') {
    const lh = 170;
    if (!drawLogo(g, W / 2 - (lh * LOGO_ASPECT) / 2, H / 2 - lh / 2, lh)) {
      drawMark(g, W / 2 - 60, 46, 120, { stroke: '#eaf6ff', paper: '#4aa8d8', lw: 2.2 });
      g.fillStyle = '#eaf6ff';
      g.font = `700 34px ${FONT_DISPLAY}`;
      g.textAlign = 'center';
      g.fillText('DESK PRINT', W / 2, 228);
      g.textAlign = 'left';
    }
    return;
  }

  if (mode === 'print') {
    g.fillStyle = '#4aa8d8';
    g.font = `600 26px ${FONT_MONO}`;
    g.fillText('IMPRIMINDO', 40, 66);
    g.fillStyle = '#ffffff';
    g.font = `600 104px ${FONT_DISPLAY}`;
    g.fillText(`${Math.round(progress * 100)}%`, 34, 184);
    g.fillStyle = '#0f2f52';
    roundRect(g, 40, 220, W - 80, 20, 10);
    g.fill();
    g.fillStyle = '#4aa8d8';
    roundRect(g, 40, 220, Math.max(20, (W - 80) * progress), 20, 10);
    g.fill();
    return;
  }

  // pronto
  g.strokeStyle = '#4aa8d8';
  g.lineWidth = 8;
  g.beginPath();
  g.arc(84, 96, 40, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(66, 97);
  g.lineTo(80, 111);
  g.lineTo(104, 84);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke();
  g.fillStyle = '#ffffff';
  g.font = `600 64px ${FONT_DISPLAY}`;
  g.fillText('PRONTO', 146, 120);

  const cols = ['#2492c8', '#c9559c', '#f2b705', '#dfe2e6'];
  const lv = [0.78, 0.62, 0.7, 0.86];
  cols.forEach((c, i) => {
    const x = 44 + i * 112;
    g.fillStyle = 'rgba(255,255,255,0.1)';
    roundRect(g, x, 186, 92, 18, 9);
    g.fill();
    g.fillStyle = c;
    roundRect(g, x, 186, 92 * lv[i], 18, 9);
    g.fill();
    g.fillStyle = 'rgba(234,246,255,0.7)';
    g.font = `600 20px ${FONT_MONO}`;
    g.fillText('CMYK'[i], x, 244);
  });
}

/** Texto de marca (logotipo gravado no corpo). */
export function brandTexture(text = 'DESK PRINT', { w = 512, h = 96, size = 54, color = '#ffffff' } = {}) {
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  // o monograma dP aplicado no plástico
  const lh = h * 0.94;
  if (drawLogo(g, (w - lh * LOGO_ASPECT) / 2, (h - lh) / 2, lh)) return c;
  g.fillStyle = color;
  g.font = `700 ${size}px ${FONT_DISPLAY}`;
  setSpacing(g, 8);
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillText(text, w / 2, h / 2 + 2);
  return c;
}

/* ---------------------------------------------------------
   Rótulos dos produtos
   --------------------------------------------------------- */
function barcode(g, x, y, w, h, seed = 7) {
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  let cx = x;
  while (cx < x + w) {
    const bw = 2 + Math.floor(rnd() * 4);
    if (rnd() > 0.4) g.fillRect(cx, y, bw, h);
    cx += bw + 2;
  }
}

export function cartridgeLabel(kind = 'black') {
  const W = 512;
  const H = 560;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const dark = kind === 'black';
  g.fillStyle = dark ? '#0d1117' : '#f3f5f8';
  g.fillRect(0, 0, W, H);

  if (dark) {
    g.fillStyle = '#2492c8';
    g.fillRect(0, 0, W, 14);
  } else {
    const cols = ['#2492c8', '#c9559c', '#f2b705'];
    cols.forEach((col, i) => {
      g.fillStyle = col;
      g.fillRect((i * W) / 3, 0, W / 3 + 1, 14);
    });
  }

  if (!drawLogo(g, 34, 34, 92)) {
    drawMark(g, 40, 50, 64, { stroke: dark ? '#eef3f8' : '#0d1117', paper: '#4aa8d8', lw: 2.4 });
    g.fillStyle = dark ? '#eef3f8' : '#0d1117';
    g.font = `700 34px ${FONT_DISPLAY}`;
    g.fillText('DESK PRINT', 116, 96);
  }

  g.font = `700 200px ${FONT_DISPLAY}`;
  g.fillStyle = dark ? '#eef3f8' : '#0d1117';
  setSpacing(g, -8);
  g.fillText(dark ? 'K' : 'CMY', 34, 330);
  setSpacing(g, 0);

  g.font = `700 30px ${FONT_MONO}`;
  g.fillStyle = dark ? '#4aa8d8' : '#0d1117';
  g.fillText(dark ? 'PRETO · XL' : 'COLORIDO · XL', 40, 400);
  g.font = `500 20px ${FONT_MONO}`;
  g.fillStyle = dark ? '#7d8796' : '#5b6573';
  g.fillText('CARTUCHO DE TINTA', 40, 440);

  g.fillStyle = dark ? '#eef3f8' : '#0d1117';
  barcode(g, 40, 474, 220, 50, dark ? 11 : 5);
  return c;
}

export function tonerLabel() {
  const W = 1024;
  const H = 216;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  g.fillStyle = '#0d1117';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#2492c8';
  g.fillRect(0, 0, 10, H);
  const lw = drawLogo(g, 34, 46, 94);
  const tx = lw ? 34 + lw + 34 : 140;
  if (!lw) drawMark(g, 44, 50, 70, { stroke: '#eef3f8', paper: '#4aa8d8', lw: 2.4 });
  g.fillStyle = '#eef3f8';
  g.font = `800 72px ${FONT_DISPLAY}`;
  setSpacing(g, -1);
  g.fillText('TONER', tx, 118);
  setSpacing(g, 0);
  g.font = `600 24px ${FONT_MONO}`;
  g.fillStyle = '#9aa0a8';
  g.fillText('ALTO RENDIMENTO', tx + 4, 160);
  g.fillStyle = '#eef3f8';
  barcode(g, 760, 60, 220, 96, 19);
  return c;
}

export function bottleLabel(letter, name, color) {
  const W = 1024;
  const H = 256;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  g.fillStyle = '#0d1117';
  g.fillRect(0, 0, W, H);
  // faixa de cor na frente (centro da textura = frente do frasco)
  g.fillStyle = color;
  g.fillRect(W / 2 - 150, 0, 300, H);
  g.fillStyle = letter === 'Y' ? '#0d1117' : '#ffffff';
  if (letter === 'K') g.fillStyle = '#eef3f8';
  g.font = `700 150px ${FONT_DISPLAY}`;
  g.textAlign = 'center';
  g.fillText(letter, W / 2, 168);
  g.font = `600 22px ${FONT_MONO}`;
  g.fillText(name, W / 2, 222);
  g.fillStyle = '#9aa0a8';
  g.font = `700 24px ${FONT_MONO}`;
  g.fillText('TINTA', W / 2 + 300, 140);
  g.textAlign = 'left';
  const lh = 66;
  if (!drawLogo(g, W / 2 - 300 - (lh * LOGO_ASPECT) / 2, H / 2 - lh / 2 - 6, lh)) {
    g.fillStyle = '#9aa0a8';
    g.textAlign = 'center';
    g.fillText('DESK PRINT', W / 2 - 300, 140);
    g.textAlign = 'left';
  }
  return c;
}

/** O dP "estampado" numa cor só (só as partes brancas do monograma), com fundo transparente. */
export function markPrintTexture(color = '#2492c8', h = 360) {
  const c = makeCanvas(Math.round(h * LOGO_ASPECT) + 8, h + 8);
  const g = c.getContext('2d');
  drawLogo(g, 4, 4, h, { tint: color });
  return c;
}

/** Rótulo da lata de tinta para serigrafia (o centro da textura fica de frente). */
export function inkCanLabel(color = '#2492c8') {
  const W = 1024;
  const H = 160;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillRect(0, 10, W, 3);
  g.fillRect(0, H - 13, W, 3);
  // dP + "TINTA" centralizados na frente da lata
  g.font = `800 80px ${FONT_DISPLAY}`;
  const tw = g.measureText('TINTA').width;
  const lh = 64;
  const lw = (LOGO_W || LOGO) ? lh * LOGO_ASPECT : 0;
  const gap = lw ? 20 : 0;
  let x = (W - (lw + gap + tw)) / 2;
  if (drawLogo(g, x, 30, lh, { tint: '#ffffff' })) x += lw + gap;
  g.fillStyle = '#ffffff';
  g.fillText('TINTA', x, 94);
  g.font = `700 21px ${FONT_DISPLAY}`;
  setSpacing(g, 6);
  g.textAlign = 'center';
  g.fillText('SERIGRAFIA', W / 2, 130);
  setSpacing(g, 0);
  g.textAlign = 'left';
  return c;
}

/** Painel do multímetro: visor, seletor e bornes. */
export function multimeterFace() {
  const W = 300;
  const H = 480;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  g.fillStyle = '#24272c';
  g.fillRect(0, 0, W, H);
  // visor de cristal líquido
  g.fillStyle = '#a7b9a4';
  roundRect(g, 26, 26, 248, 122, 10);
  g.fill();
  g.fillStyle = '#1c231b';
  g.textAlign = 'right';
  g.font = `700 84px ${FONT_DISPLAY}`;
  g.fillText('5.02', 232, 118);
  g.font = `800 28px ${FONT_DISPLAY}`;
  g.fillText('V', 262, 118);
  // escalas em volta do seletor
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#d9dde2';
  g.font = `700 19px ${FONT_DISPLAY}`;
  [
    ['OFF', -90],
    ['V~', -38],
    ['V', 8],
    ['mA', 52],
    ['A', 128],
    ['Ω', 172],
    ['))', 218],
  ].forEach(([t, a]) => {
    const r = (a * Math.PI) / 180;
    g.fillText(t, 150 + Math.cos(r) * 112, 290 + Math.sin(r) * 104);
  });
  g.strokeStyle = '#444951';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(150, 290, 80, 0, Math.PI * 2);
  g.stroke();
  // bornes das pontas de prova
  [
    ['#d8403a', 70],
    ['#0d0e10', 150],
    ['#0d0e10', 230],
  ].forEach(([col, x]) => {
    g.fillStyle = '#3a3e45';
    g.beginPath();
    g.arc(x, 438, 22, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = col;
    g.beginPath();
    g.arc(x, 438, 15, 0, Math.PI * 2);
    g.fill();
  });
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  return c;
}

/** Tela de serigrafia: emulsão azul com o estêncil da marca. */
export function screenMeshTexture() {
  const W = 1024;
  const H = 768;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  // malha aberta (tecido)
  g.fillStyle = '#e9e4cc';
  g.fillRect(0, 0, W, H);
  if (LOGO) {
    // emulsão azul com o logo da loja vazado no estêncil
    g.fillStyle = '#1f47c4';
    g.fillRect(0, 0, W, H);
    const lh = 440;
    drawLogo(g, (W - lh * LOGO_ASPECT) / 2, (H - lh) / 2, lh, { tint: '#e9e4cc' });
    g.globalAlpha = 0.18;
    g.fillStyle = '#000000';
    for (let x = 0; x < W; x += 4) g.fillRect(x, 0, 1, H);
    for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
    g.globalAlpha = 1;
    return c;
  }
  // emulsão com recorte do estêncil
  g.save();
  g.fillStyle = '#1f47c4';
  g.beginPath();
  g.rect(0, 0, W, H);
  // recorte: marca + texto (regra evenodd)
  const mx = W / 2 - 170;
  const my = 170;
  const k = 340 / 32;
  const rr = (x, y, w, h, r) => {
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  };
  rr(mx + 3 * k, my + 6.5 * k, 26 * k, 14 * k, 4 * k);
  g.fill('evenodd');
  g.restore();
  // parte interna da impressora (emulsão de novo) e folha aberta
  g.fillStyle = '#1f47c4';
  roundRect(g, mx + 5.4 * k, my + 8.9 * k, 21.2 * k, 9.2 * k, 2 * k);
  g.fill();
  g.fillStyle = '#e9e4cc';
  roundRect(g, mx + 10.5 * k, my + 14.5 * k, 11 * k, 13.1 * k, 1.6 * k);
  g.fill();
  g.fillRect(mx + 8 * k, my + 13.7 * k, 16 * k, 1.6 * k);
  // texto vazado
  g.font = `700 92px ${FONT_DISPLAY}`;
  g.textAlign = 'center';
  setSpacing(g, 6);
  g.fillText('DESK PRINT', W / 2, 660);
  setSpacing(g, 0);
  g.textAlign = 'left';
  // trama do tecido
  g.globalAlpha = 0.18;
  g.fillStyle = '#000000';
  for (let x = 0; x < W; x += 4) g.fillRect(x, 0, 1, H);
  for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
  g.globalAlpha = 1;
  return c;
}
