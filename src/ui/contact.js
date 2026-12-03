/** Copiar endereço (com confirmação) e ano do rodapé. */
export function initContact() {
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    const label = btn.querySelector('[data-copy-label]');
    if (!label) return;
    label.setAttribute('aria-live', 'polite');
    const original = label.textContent;
    let timer = 0;
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        label.textContent = 'Endereço copiado';
        btn.classList.add('is-done');
      } catch {
        label.textContent = 'Não foi possível copiar';
      }
      clearTimeout(timer);
      timer = setTimeout(() => {
        label.textContent = original;
        btn.classList.remove('is-done');
      }, 2200);
    });
  });

  const year = String(new Date().getFullYear());
  document.querySelectorAll('[data-year]').forEach((el) => {
    el.textContent = year;
  });
}
