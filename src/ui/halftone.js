const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Campo de retícula (halftone) da chamada final: pontos que ondulam devagar
 * e crescem perto do cursor — a "impressão" reagindo ao visitante.
 */
export function initHalftone(canvas, { reduced }) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const section = canvas.parentElement;
  let w = 0;
  let h = 0;
  let visible = false;
  let raf = 0;
  const mouse = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4 };
  const BUCKETS = 8;

  function draw(t) {
    ctx.clearRect(0, 0, w, h);
    const gap = w < 640 ? 15 : 19;
    const cols = Math.ceil(w / gap) + 1;
    const rows = Math.ceil(h / gap) + 1;
    if (mouse.tx < -9e3) {
      mouse.x = mouse.tx;
      mouse.y = mouse.ty;
    } else {
      if (mouse.x < -9e3) {
        mouse.x = mouse.tx;
        mouse.y = mouse.ty;
      }
      mouse.x += (mouse.tx - mouse.x) * 0.14;
      mouse.y += (mouse.ty - mouse.y) * 0.14;
    }
    const paths = Array.from({ length: BUCKETS }, () => new Path2D());
    const narrow = w < 760;
    for (let j = 0; j < rows; j++) {
      const y = j * gap;
      const ny = y / h;
      for (let i = 0; i < cols; i++) {
        const x = i * gap + (j % 2) * gap * 0.5;
        const nx = x / w;
        const side = narrow ? 0.35 + 0.65 * smooth(0.55, 1, ny) : smooth(0.3, 1, nx);
        const wave = 0.5 + 0.5 * Math.sin(x * 0.011 + t * 0.6) * Math.cos(y * 0.017 - t * 0.45);
        let v = side * (0.22 + 0.78 * wave) * (1 - Math.abs(ny - 0.5) * 0.9);
        const dx = x - mouse.x;
        const dy = y - mouse.y;
        v += Math.exp(-(dx * dx + dy * dy) / (2 * 120 * 120)) * 0.85;
        if (v < 0.07) continue;
        v = Math.min(1, v);
        const r = v * gap * 0.3;
        const b = Math.min(BUCKETS - 1, Math.floor(v * BUCKETS));
        paths[b].moveTo(x + r, y);
        paths[b].arc(x, y, r, 0, Math.PI * 2);
      }
    }
    // retícula no ciano da marca, discreta (textura de impressão, não "neon")
    paths.forEach((p, b) => {
      ctx.fillStyle = `rgba(36, 146, 200, ${(0.04 + (b / (BUCKETS - 1)) * 0.24).toFixed(3)})`;
      ctx.fill(p);
    });
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = r.width;
    h = r.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(performance.now() / 1000);
  }

  const loop = (now) => {
    raf = 0;
    if (!visible) return;
    draw(now / 1000);
    raf = requestAnimationFrame(loop);
  };

  if (!reduced) {
    section.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = canvas.getBoundingClientRect();
      mouse.tx = e.clientX - r.left;
      mouse.ty = e.clientY - r.top;
    });
    section.addEventListener('pointerleave', () => {
      mouse.tx = -1e4;
      mouse.ty = -1e4;
    });
  }

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !reduced && !raf) raf = requestAnimationFrame(loop);
  }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
}
