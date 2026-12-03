const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

/** As palavras "acendem" conforme o texto atravessa a tela (guia a leitura). */
export function initHighlight({ reduced }) {
  const els = [...document.querySelectorAll('[data-highlight]')];
  if (reduced || !els.length) return;

  const groups = els.map((el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map((w) => `<span class="hw">${esc(w)}</span>`).join(' ');
    el.classList.add('is-split');
    return { el, words: [...el.querySelectorAll('.hw')], lit: -1 };
  });

  let ticking = false;
  const update = () => {
    ticking = false;
    const vh = window.innerHeight;
    const start = vh * 0.9;
    const end = vh * 0.45;
    groups.forEach((g) => {
      const r = g.el.getBoundingClientRect();
      const p = clamp01((start - r.top) / (start - end + r.height));
      const n = Math.round(p * g.words.length);
      if (n === g.lit) return;
      g.lit = n;
      g.words.forEach((w, i) => w.classList.toggle('is-lit', i < n));
    });
  };
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
}
