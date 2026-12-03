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

  // a vitrine 3D só carrega quando a seção se aproxima
  const io = new IntersectionObserver(
    async (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      try {
        // os rótulos dos produtos levam o logo da loja: espera ele carregar
        const [{ createProductViewer }] = await Promise.all([import('../three/productScene.js'), loadLogo()]);
        viewer = createProductViewer(canvas, { reduced, quality, initial: items[current].dataset.product });
        if (!viewer) frame.classList.add('no-webgl');
      } catch (err) {
        console.warn('[viewer]', err);
        frame.classList.add('no-webgl');
      }
    },
    { rootMargin: '700px 0px' },
  );
  io.observe(frame);
}
