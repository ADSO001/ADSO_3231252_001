/* SIGCMI: indicadores de actividad vinculados a operaciones reales. */
(() => {
  'use strict';
  const root = document.documentElement;
  const active = new Map();
  const labels = {
    es: ['Cargando…', 'Procesando…', 'Buscando dirección…'],
    en: ['Loading…', 'Processing…', 'Searching address…'],
    fr: ['Chargement…', 'Traitement…', 'Recherche d’adresse…'],
    de: ['Wird geladen…', 'Wird verarbeitet…', 'Adresse wird gesucht…'],
    pt: ['Carregando…', 'Processando…', 'Buscando endereço…']
  };
  const label = i => (labels[root.lang] || labels.es)[i];
  let progress, notice, message, timer;
  function mount() {
    if (progress || !document.body) return;
    progress = document.createElement('div');
    progress.className = 'sig-load-progress'; progress.hidden = true;
    progress.setAttribute('aria-hidden', 'true');
    notice = document.createElement('div'); notice.className = 'sig-load-notice'; notice.hidden = true;
    notice.setAttribute('role', 'status'); notice.setAttribute('aria-live', 'polite');
    notice.setAttribute('data-sig-i18n-ignore', 'true');
    const spinner = document.createElement('span'); spinner.className = 'sig-load-spinner'; spinner.setAttribute('aria-hidden','true');
    message = document.createElement('span'); notice.append(spinner, message);
    document.body.append(progress, notice);
  }
  function render() {
    if (!active.size) { clearTimeout(timer); timer = undefined; if (progress) progress.hidden = notice.hidden = true; return; }
    mount(); if (!progress) return;
    message.textContent = label([...active.values()].some(item => item.kind === 'action') ? 1 : 0);
    if (!progress.hidden || timer) return;
    // Las operaciones rápidas no producen parpadeos ni demoras artificiales.
    timer = setTimeout(() => { timer = undefined; if (active.size) progress.hidden = notice.hidden = false; }, 180);
  }
  function begin(key, { button, kind = 'action', timeout = 0 } = {}) {
    if (active.has(key)) return null;
    const previous = button?.getAttribute('aria-busy');
    const entry = {kind, button, previous, timeout: undefined};
    active.set(key, entry);
    if (button) { button.classList.add('sig-load-button'); button.setAttribute('aria-busy','true'); }
    const end = () => {
      if (active.get(key) !== entry) return;
      clearTimeout(entry.timeout); active.delete(key);
      if (button) { button.classList.remove('sig-load-button'); if (previous === null) button.removeAttribute('aria-busy'); else button.setAttribute('aria-busy',previous); }
      render();
    };
    entry.end = end;
    if (timeout) entry.timeout = setTimeout(end, timeout);
    render(); return end;
  }
  function reset() { for (const entry of [...active.values()]) entry.end(); }
  function samePageTarget(target) { return !target || target.toLowerCase() === '_self'; }
  function internal(url) { return ['http:','https:'].includes(url.protocol) && url.origin === location.origin; }
  function shouldNavigate(anchor, event) {
    if (!anchor || anchor.hasAttribute('download') || anchor.hasAttribute('data-no-loading') || !samePageTarget(anchor.target)) return false;
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return false;
    const raw = anchor.getAttribute('href'); if (!raw || raw.startsWith('#')) return false;
    const url = new URL(anchor.href, location.href);
    if (!internal(url) || (url.pathname === location.pathname && url.search === location.search && url.hash)) return false;
    return !/\/(?:uploads|pdf)(?:\/|$)|\.(?:pdf|zip|xlsx?|csv)$/i.test(url.pathname);
  }
  // Escuchar al final de la propagación: respeta validación nativa, confirmaciones y preventDefault de cada vista.
  window.addEventListener('submit', event => {
    if (event.defaultPrevented) return;
    const form = event.target; if (!(form instanceof HTMLFormElement)) return;
    if (active.has(form)) { event.preventDefault(); return; }
    const button = event.submitter;
    if (form.hasAttribute('data-no-loading') || !samePageTarget(button?.getAttribute('formtarget') || form.target)) return;
    if ((button?.getAttribute('formmethod') || form.method).toLowerCase() === 'dialog') return;
    const url = new URL(button?.getAttribute('formaction') || form.action, location.href); if (!internal(url)) return;
    // No deshabilitar controles: así el navegador conserva name/value del botón y todos los datos del formulario.
    begin(form, {button: button || form.querySelector('button[type="submit"],input[type="submit"]'), kind: 'action', timeout: 30000});
  });
  window.addEventListener('click', event => {
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    const anchor = event.target.closest('a[href]');
    if (shouldNavigate(anchor,event)) begin('navigation',{kind:'navigation',timeout:30000});
  });
  window.addEventListener('pageshow', event => { if (event.persisted) reset(); });
  window.addEventListener('pagereveal', event => {
    if (!event.viewTransition) root.classList.add('sig-page-fallback');
  });
  window.SIGCMILoading = Object.freeze({begin, label});
  function ready() { mount(); root.classList.add('sig-motion-ready'); render(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, {once:true}); else ready();
})();
