/** Cabeçalho: estado ao rolar, progresso de leitura, seção ativa, menu mobile e barra de ação. */
export function initHeader() {
  const header = document.querySelector('[data-header]');
  const progress = document.querySelector('[data-progress]');
  const actionbar = document.querySelector('[data-actionbar]');
  const hero = document.querySelector('[data-hero]');
  const waFloat = document.querySelector('.wa-float');

  // a barra de ação (celular) sai de cena quando os botões de contato da própria página estão visíveis
  const covering = new Set();

  let ticking = false;
  const update = () => {
    ticking = false;
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 24);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.setProperty('--progress', max > 0 ? Math.min(1, y / max).toFixed(4) : '0');
    if (actionbar && hero)
      actionbar.classList.toggle('is-visible', y > hero.offsetHeight * 0.7 && covering.size === 0);
    // o WhatsApp flutuante sai de cena onde a página já mostra os botões de contato
    if (waFloat) waFloat.classList.toggle('is-hidden', covering.size > 0);
  };

  if (actionbar) {
    const coverIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? covering.add(e.target) : covering.delete(e.target)));
      update();
    });
    document.querySelectorAll('.contact__actions, .cta__actions, .footer').forEach((el) => coverIO.observe(el));
  }
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();

  // seção ativa no menu
  const links = [...document.querySelectorAll('[data-nav]')];
  const byId = new Map(links.map((a) => [a.dataset.nav, a]));
  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((l) => l.classList.remove('is-active'));
        byId.get(e.target.id)?.classList.add('is-active');
      });
    },
    { rootMargin: '-45% 0px -50% 0px' },
  );
  ['inicio', 'produtos', 'diferenciais', 'contato'].forEach((id) => {
    const s = document.getElementById(id);
    if (s) spy.observe(s);
  });

  // menu mobile
  const toggle = document.querySelector('[data-menu-toggle]');
  const menu = document.querySelector('[data-menu]');
  const label = document.querySelector('[data-menu-label]');
  if (!toggle || !menu) return;
  let closeTimer = 0;
  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
  const open = () => {
    clearTimeout(closeTimer);
    menu.hidden = false;
    // força o navegador a desenhar a gaveta fora da tela (à direita) antes de animar,
    // senão ela aparece de uma vez, sem deslizar
    void menu.offsetWidth;
    menu.classList.add('is-open');
    toggle.setAttribute('aria-expanded', 'true');
    label.textContent = 'Fechar menu';
    document.documentElement.style.overflow = 'hidden';
    menu.querySelector('a')?.focus({ preventScroll: true });
  };
  const close = (returnFocus = true) => {
    if (!isOpen()) return;
    menu.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    label.textContent = 'Abrir menu';
    document.documentElement.style.overflow = '';
    closeTimer = setTimeout(() => {
      menu.hidden = true;
    }, 520);
    if (returnFocus) toggle.focus({ preventScroll: true });
  };
  toggle.addEventListener('click', () => (isOpen() ? close() : open()));
  menu.querySelectorAll('[data-menu-link]').forEach((a) => a.addEventListener('click', () => close(false)));
  // botão de fechar dentro da gaveta (ela fica por cima do cabeçalho)
  menu.querySelector('[data-menu-close]')?.addEventListener('click', () => close());
  // tocar no fundo escurecido (fora da gaveta) fecha o menu
  menu.addEventListener('click', (e) => {
    if (e.target === menu) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
  window.matchMedia('(min-width: 861px)').addEventListener('change', (e) => {
    if (e.matches) close(false);
  });
}
