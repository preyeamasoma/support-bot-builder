import { mountSupportWidget } from './ui.js';

function autoBootstrap() {
  if (typeof document === 'undefined') return;

  const scriptEl =
    document.currentScript ||
    document.querySelector('script[data-bot-id]');

  if (!scriptEl) return;

  const botId = scriptEl.getAttribute('data-bot-id');
  if (!botId) return;

  let apiBase = scriptEl.getAttribute('data-api-base') || '';
  if (!apiBase && scriptEl.src) {
    try {
      apiBase = new URL(scriptEl.src, window.location.href).origin;
    } catch {
      apiBase = window.location.origin;
    }
  }
  if (!apiBase) apiBase = window.location.origin;

  const startMount = () => {
    mountSupportWidget({
      botId,
      apiBase: apiBase.replace(/\/$/, ''),
      defaultOpen: scriptEl.getAttribute('data-open') === 'true',
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startMount, { once: true });
  } else {
    startMount();
  }
}

autoBootstrap();

export { mountSupportWidget };
