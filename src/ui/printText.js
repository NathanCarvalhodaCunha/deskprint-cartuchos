import { gsap } from 'gsap';

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function collectWords(el) {
  const words = [];
  el.childNodes.forEach((node) => {
    const cls = node.nodeType === 1 ? node.getAttribute('class') || '' : '';
    if (node.nodeType !== 1 && node.nodeType !== 3) return;
    node.textContent
      .split(/\s+/)
      .filter(Boolean)
      .forEach((w) => words.push({ w, cls }));
  });
  return words;
}

const originals = new WeakMap();

/**
 * Quebra um elemento nas linhas visuais atuais (respeita a largura real),
 * para cada linha ser "impressa" separadamente.
 */
export function splitLines(el) {
  // dividir de novo um elemento já dividido parte sempre do HTML original
  if (originals.has(el)) el.innerHTML = originals.get(el);
  const original = el.innerHTML;
  originals.set(el, original);
  const words = collectWords(el);
  el.innerHTML = words.map(({ w, cls }) => `<span class="sw ${cls}">${esc(w)}</span>`).join(' ');
  const spans = [...el.querySelectorAll(':scope > .sw')];
  const lines = [];
  let top = null;
  spans.forEach((s) => {
    const y = s.offsetTop;
    if (top === null || Math.abs(y - top) > 4) {
      lines.push([]);
      top = y;
    }
    lines[lines.length - 1].push(s.outerHTML);
  });
  el.innerHTML = lines.map((ws) => `<span class="pl"><span class="pl__ink">${ws.join(' ')}</span></span>`).join(' ');
  return {
    lines: [...el.querySelectorAll('.pl')],
    revert() {
      el.innerHTML = original;
    },
  };
}

/** Linha do tempo da cabeça de impressão percorrendo cada linha. */
export function printTimeline(lines, { speed = 1500, min = 0.34, max = 0.72, total = 0, overlap = 0.04 } = {}) {
  const tl = gsap.timeline();
  const fixed = total ? total / Math.max(1, lines.length) : 0;
  let at = 0;
  lines.forEach((line) => {
    const w = line.getBoundingClientRect().width || 400;
    const d = Math.min(max, Math.max(min, fixed || w / speed));
    // immediateRender:false — a cabeça só acende quando chega a vez da linha
    tl.set(line, { '--head': 1, immediateRender: false }, at);
    tl.fromTo(line, { '--p': 0 }, { '--p': 1, duration: d, ease: 'power1.inOut', immediateRender: false }, at);
    tl.to(line, { '--head': 0, duration: 0.22, ease: 'power1.out' }, at + d - 0.04);
    at += d - overlap;
  });
  return tl;
}

/** Títulos de seção marcados com data-print são impressos ao entrar na tela. */
export function initPrintHeadings({ reduced }) {
  const els = [...document.querySelectorAll('[data-print]')];
  if (reduced) {
    els.forEach((el) => el.classList.add('is-printed'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        const el = entry.target;
        const split = splitLines(el);
        gsap.set(split.lines, { '--p': 0, '--head': 0 });
        el.classList.add('is-printed');
        printTimeline(split.lines).eventCallback('onComplete', () => split.revert());
      });
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.2 },
  );
  els.forEach((el) => io.observe(el));
}
