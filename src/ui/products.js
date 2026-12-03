import { loadLogo } from '../three/textures.js';

/** Lista de produtos (acordeão com um item sempre aberto) ligada à vitrine 3D. */
export function initProducts({ reduced, quality }) {
  const list = document.querySelector('[data-products]');
  if (!list) return;
  const items = [...list.querySelectorAll('.pitem')];
  const idxEl = document.querySelector('[data-viewer-index]');
  const nameEl = document.querySelector('[data-viewer-name]');
  const canvas = document.querySelector('[data-viewer-canvas]');
  const frame = document.querySelector('[data-viewer]');
  let viewer = null;
  let current = Math.max(0, items.findIndex((i) => i.classList.contains('is-open')));

  const select = (i) => {
    if (i === current) return;
    current = i;
    items.forEach((item, k) => {
      const open = k === i;
      item.classList.toggle('is-open', open);
      item.querySelector('.pitem__btn').setAttribute('aria-expanded', String(open));
    });
    idxEl.textContent = String(i + 1).padStart(2, '0');
    nameEl.textContent = items[i].querySelector('.pitem__name').textContent;
    viewer?.show(items[i].dataset.product);
  };

  items.forEach((item, i) => {
    item.querySelector('.pitem__btn').addEventListener('click', () => select(i));
  });

  // A vitrine 3D carrega quando a seção se aproxima E depois da abertura do topo
  // (as duas cenas 3D juntas pesariam no celular). Nunca espera mais de 8 s pela abertura.
  let near = false;
  let introOver = !!window.__dpIntroDone;
  let started = false;
  const load = async () => {
    try {
      // os rótulos dos produtos levam o logo da loja: espera ele carregar
      const [{ createProductViewer }] = await Promise.all([import('../three/productScene.js'), loadLogo()]);
      viewer = createProductViewer(canvas, { reduced, quality, initial: items[current].dataset.product });
      if (!viewer) frame.classList.add('no-webgl');
    } catch (err) {
      console.warn('[viewer]', err);
      frame.classList.add('no-webgl');
    }
  };
  const start = () => {
    if (started || !near || !introOver) return;
    started = true;
    if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 1200 });
    else setTimeout(load, 150);
  };
  const finishIntro = () => {
    introOver = true;
    start();
  };
  window.addEventListener('dp:intro-done', finishIntro, { once: true });
  setTimeout(finishIntro, 8000);
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      near = true;
      start();
    },
    { rootMargin: '400px 0px' },
  );
  io.observe(frame);
}
