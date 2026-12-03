import { gsap } from 'gsap';
import { createHeroScene } from './three/heroScene.js';
import { loadLogo } from './three/textures.js';
import { splitLines, printTimeline, initPrintHeadings } from './ui/printText.js';
import { initHighlight } from './ui/highlight.js';
import { initHeader } from './ui/header.js';
import { initContact } from './ui/contact.js';
import { initHalftone } from './ui/halftone.js';
import { initProducts } from './ui/products.js';

clearTimeout(window.__dpFailsafe);

// As animações seguem o relógio real: num aparelho lento o 3D perde quadros,
// mas o texto e a abertura terminam no tempo certo (sem "câmera lenta").
gsap.ticker.lagSmoothing(0);

const root = document.documentElement;
// Só em desenvolvimento: ?motion=full força a versão completa mesmo com "reduzir movimento" ligado no sistema.
const forceMotion = import.meta.env.DEV && new URLSearchParams(location.search).get('motion') === 'full';
const reduced = !forceMotion && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// Se o "failsafe" do <head> já revelou a página, não refazemos a abertura.
const late = root.classList.contains('no-intro');

function detectQuality() {
  const cores = navigator.hardwareConcurrency || 8;
  const memory = navigator.deviceMemory || 8;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const small = Math.min(window.screen.width, window.screen.height) < 820;
  return cores < 4 || memory < 4 || (coarse && small) ? 'low' : 'high';
}
// Só em desenvolvimento: ?quality=low|high força o nível (para comparar o custo da cena).
const forceQuality = import.meta.env.DEV && new URLSearchParams(location.search).get('quality');
const quality = forceQuality === 'low' || forceQuality === 'high' ? forceQuality : detectQuality();

/** A quebra das linhas e os textos desenhados no 3D dependem das fontes carregadas. */
function waitFonts(timeout = 1800) {
  if (!document.fonts?.load) return Promise.resolve();
  const loads = Promise.all([
    document.fonts.load('800 64px "Manrope Variable"'),
    document.fonts.load('500 16px "Manrope Variable"'),
  ]).catch(() => {});
  return Promise.race([loads, new Promise((resolve) => setTimeout(resolve, timeout))]);
}
const fontsReady = waitFonts();
// As texturas 3D (folha impressa, tela, rótulos) usam as fontes e o logo da loja.
const texturesReady = Promise.all([fontsReady, loadLogo()]);

/* =========================================================
   Seções
   ========================================================= */
initHeader();
initContact();
initProducts({ reduced, quality });
initHighlight({ reduced });
initHalftone(document.querySelector('[data-halftone]'), { reduced });
fontsReady.then(() => initPrintHeadings({ reduced: reduced || late }));

/* =========================================================
   Hero
   ========================================================= */
const heroEl = document.querySelector('[data-hero]');
const canvas = heroEl.querySelector('[data-hero-canvas]');
const titleEl = heroEl.querySelector('[data-hero-title]');
const statusEl = heroEl.querySelector('[data-status]');
const eyebrow = heroEl.querySelector('.hero__eyebrow');
const sub = heroEl.querySelector('.hero__sub');
const actions = heroEl.querySelector('.hero__actions');
const foot = heroEl.querySelector('.hero__foot');

const setStatus = (state) => {
  if (statusEl) statusEl.dataset.state = state;
};

const headerEl = document.querySelector('[data-header]');
const copyEl = heroEl.querySelector('.hero__copy');

/**
 * Espaço livre para a impressora, medido no layout real (o CSS decide o modo):
 * - lado a lado: à direita da coluna de texto;
 * - empilhado (celular, tablet em pé, tela quase quadrada): entre o cabeçalho e o texto.
 */
function heroFreeArea() {
  const cr = canvas.getBoundingClientRect();
  const k = copyEl.getBoundingClientRect();
  const stacked = getComputedStyle(heroEl).getPropertyValue('--hero-stack').trim() === '1';
  const top = headerEl.offsetHeight + 8;
  if (stacked) return { stacked, left: 0, right: cr.width, top, bottom: k.top - cr.top - 16 };
  return {
    stacked,
    left: k.right - cr.left - Math.min(40, cr.width * 0.03),
    right: cr.width - Math.max(20, cr.width * 0.03),
    top,
    bottom: cr.height - 64,
  };
}

let hero = null;
try {
  hero = createHeroScene(canvas, { quality, reduced, freeArea: heroFreeArea });
} catch (err) {
  console.warn('[hero]', err);
}
if (!hero) heroEl.classList.add('no-webgl');
// o texto pode mudar de altura (fontes carregando, giro do tablet): reposiciona a impressora
if (hero) {
  new ResizeObserver(() => {
    hero.resize();
    if (settled) requestAnimationFrame(() => hero.renderOnce());
  }).observe(copyEl);
}

const tick = (time, deltaMs) => hero.frame(time, deltaMs / 1000);
if (hero) {
  new IntersectionObserver(([entry]) => hero.setActive(entry.isIntersecting), { rootMargin: '120px 0px' }).observe(
    heroEl,
  );
  gsap.ticker.add(tick);
  texturesReady.then(() => hero.redrawTextures());
}

/** Movimento reduzido: terminada a abertura, a cena fica parada e só é redesenhada quando muda. */
let settled = false;
function settle() {
  if (!hero || !reduced || settled) return;
  settled = true;
  gsap.ticker.remove(tick);
  const draw = () => requestAnimationFrame(() => hero.renderOnce());
  new ResizeObserver(draw).observe(canvas);
  texturesReady.then(draw);
}

/* ---------- abertura ---------- */
const T_PAPER = 1.7; // a folha começa a sair
const D_PAPER = 1.8; // duração da impressão
const T_TEXT = 1.85; // a mensagem entra junto com a folha

const ZERO = { particles: 0, reveal: 0, key: 0, panel: 0, tray: 0, printing: 0, paper: 0, frame: 0, dolly: 0 };
const FINAL = { particles: 1, reveal: 1, key: 1, panel: 1, tray: 1, printing: 0, paper: 1, frame: 1, dolly: 1 };

const printStart = () => {
  hero.setScreen('print');
  setStatus('printing');
};
const printDone = () => {
  hero.setScreen('ready');
  setStatus('ready');
};

function showFinal() {
  if (hero) {
    Object.assign(hero.state, FINAL);
    hero.setScreen('ready');
  }
  setStatus('ready');
  gsap.set([eyebrow, sub, actions, foot], { opacity: 1, y: 0 });
  gsap.set(titleEl, { visibility: 'visible' });
}

/** Texto do hero: o título é "impresso" linha a linha, no ritmo da folha saindo. */
function heroTextTimeline() {
  const splits = [...titleEl.querySelectorAll('.hero__line')].map((el) => splitLines(el));
  const lines = splits.flatMap((s) => s.lines);
  gsap.set(lines, { '--p': 0, '--head': 0 });
  gsap.set(titleEl, { visibility: 'visible' });

  const tl = gsap.timeline({ onComplete: () => splits.forEach((s) => s.revert()) });
  const rise = (el, at, duration = 0.8) =>
    tl.fromTo(el, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration, ease: 'power3.out' }, at);

  rise(eyebrow, 0, 0.7);
  tl.add(printTimeline(lines, { total: 1.2, min: 0.3, max: 0.62 }), 0.3);
  rise(sub, 1.2);
  rise(actions, 1.4);
  rise(foot, 1.8, 1);
  return tl;
}

/** Texto em versão suave: só opacidade. */
function calmText(tl, at = 0) {
  const fade = (el, t, duration = 0.7) =>
    tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration, ease: 'power1.out' }, at + t);
  gsap.set(titleEl, { visibility: 'visible' });
  fade(eyebrow, 0);
  fade(titleEl, 0.15, 0.9);
  fade(sub, 0.4);
  fade(actions, 0.55);
  fade(foot, 0.8);
  return tl;
}

/** A sequência cinematográfica da impressora (valores lidos pela cena 3D a cada quadro). */
function fullIntro() {
  const S = hero.state;
  const tl = gsap
    .timeline({ paused: true })
    .to(S, { particles: 1, duration: 1.4, ease: 'power1.out' }, 0)
    .to(S, { dolly: 1, duration: 3.2, ease: 'power3.out' }, 0.05)
    .to(S, { reveal: 1, duration: 1.7, ease: 'power2.inOut' }, 0.25)
    .to(S, { key: 1, duration: 1.5, ease: 'power2.inOut' }, 0.85)
    .call(() => hero.setScreen('boot'), null, 1.2)
    .to(S, { panel: 1, duration: 0.9, ease: 'none' }, 1.2)
    .to(S, { tray: 1, duration: 0.6, ease: 'power2.inOut' }, 1.35)
    .call(printStart, null, T_PAPER)
    .to(S, { printing: 1, duration: 0.25, ease: 'power1.out' }, T_PAPER)
    .to(S, { paper: 1, duration: D_PAPER, ease: 'none' }, T_PAPER)
    .to(S, { frame: 1, duration: 1.8, ease: 'power3.inOut' }, 1.65)
    .to(S, { printing: 0, duration: 0.35, ease: 'power1.in' }, T_PAPER + D_PAPER - 0.25)
    .call(printDone, null, T_PAPER + D_PAPER);
  fontsReady.then(() => tl.add(heroTextTimeline(), Math.max(T_TEXT, tl.time() + 0.05)));
  return tl;
}

/** Versão suave (reduzir movimento): sem câmera nem giro; luzes, painel e folha surgem com calma. */
function calmIntro() {
  const S = hero.state;
  Object.assign(S, { frame: 1, dolly: 1 });
  const t0 = 1.3;
  const tl = gsap
    .timeline({ paused: true })
    .to(S, { particles: 1, duration: 1.2, ease: 'power1.out' }, 0)
    .to(S, { reveal: 1, duration: 1.2, ease: 'power2.inOut' }, 0.1)
    .to(S, { key: 1, duration: 1.2, ease: 'power2.inOut' }, 0.5)
    .call(() => hero.setScreen('boot'), null, 0.8)
    .to(S, { panel: 1, duration: 0.8, ease: 'power1.inOut' }, 0.8)
    .to(S, { tray: 1, duration: 0.6, ease: 'power2.inOut' }, 1.0)
    .call(printStart, null, t0)
    .to(S, { printing: 1, duration: 0.25, ease: 'power1.out' }, t0)
    .to(S, { paper: 1, duration: D_PAPER, ease: 'none' }, t0)
    .to(S, { printing: 0, duration: 0.35, ease: 'power1.in' }, t0 + D_PAPER - 0.25)
    .call(printDone, null, t0 + D_PAPER);
  return calmText(tl, 0.2);
}

const startedBelow = window.scrollY > window.innerHeight * 0.35;
let intro = null;

/** A vitrine de produtos (o outro 3D) só carrega depois da abertura: nada disputa o celular com ela. */
const introDone = () => {
  window.__dpIntroDone = true;
  window.dispatchEvent(new Event('dp:intro-done'));
};

if (late || startedBelow) {
  showFinal();
  settle();
  introDone();
} else if (hero) {
  intro = reduced ? calmIntro() : fullIntro();
  // a abertura começa com os shaders compilados e as texturas (fontes + logo) prontas,
  // para não travar no meio — e nunca espera mais que 1,5 s
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  Promise.race([Promise.all([hero.ready, texturesReady]), wait(1500)]).then(() => {
    hero.renderOnce();
    requestAnimationFrame(() => intro.play());
  });

  // Qualquer interação acelera o restante da abertura: nada de esperar.
  const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
  // (vale também antes de a abertura começar a tocar: ela já parte acelerada)
  const hurry = () => {
    if (intro.progress() >= 1) return;
    const left = intro.duration() - intro.time();
    if (left > 0.9) intro.timeScale(Math.max(intro.timeScale(), left / 0.9));
  };
  const onScroll = () => {
    if (window.scrollY > 8) hurry();
  };
  events.forEach((type) => window.addEventListener(type, hurry, { passive: true }));
  window.addEventListener('scroll', onScroll, { passive: true });
  intro.eventCallback('onComplete', () => {
    events.forEach((type) => window.removeEventListener(type, hurry));
    window.removeEventListener('scroll', onScroll);
    settle();
    introDone();
  });
} else {
  // Sem WebGL: ilustração estática e só a entrada do texto.
  setStatus('ready');
  fontsReady.then(() => (reduced ? calmText(gsap.timeline(), 0.1) : heroTextTimeline().delay(0.15)));
  introDone();
}

// Só em desenvolvimento: refazer a abertura (pausada) para inspecionar cada fase.
if (import.meta.env.DEV && hero) {
  window.__dp = {
    hero,
    replay(mode = reduced ? 'calm' : 'full') {
      intro?.kill();
      settled = false;
      gsap.ticker.remove(tick);
      gsap.ticker.add(tick);
      Object.assign(hero.state, ZERO);
      hero.setScreen('off');
      setStatus('');
      gsap.set([eyebrow, sub, actions, foot], { opacity: 0, y: 0 });
      gsap.set(titleEl, { visibility: 'hidden', opacity: 1 });
      intro = mode === 'calm' ? calmIntro() : fullIntro();
      return intro;
    },
  };
}
