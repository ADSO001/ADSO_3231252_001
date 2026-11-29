(() => {
  const createIcon = (type) => {
    if (type === 'menu') {
      return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16"></path><path d="M4 12h16"></path><path d="M4 17h10"></path></svg>';
    }
    return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18"></path><path d="M6 6l12 12"></path></svg>';
  };

  const sidebar = document.querySelector('.sig-admin-sidebar');
  if (sidebar) {
    const bar = document.createElement('header');
    bar.className = 'sig-admin-top';

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'sig-menu-toggle';
    toggle.innerHTML = createIcon('menu');
    toggle.setAttribute('aria-label', 'Abrir navegación');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', 'sig-admin-menu');

    const logoWrap = document.createElement('div');
    logoWrap.className = 'sig-admin-top__brand';
    const logo = document.createElement('img');
    logo.src = '/img/logo.png';
    logo.alt = 'SIGCMI';
    const brandName = document.createElement('strong');
    brandName.textContent = 'SIGCMI';
    logoWrap.append(logo, brandName);

    bar.append(toggle, logoWrap);
    document.body.prepend(bar);

    const backdrop = document.createElement('button');
    backdrop.type = 'button';
    backdrop.className = 'sig-menu-backdrop';
    backdrop.tabIndex = -1;
    backdrop.setAttribute('aria-label', 'Cerrar navegación');
    document.body.append(backdrop);

    sidebar.id = 'sig-admin-menu';
    sidebar.classList.add('sig-drawer-ready');
    sidebar.setAttribute('aria-label', 'Navegación de administración');

    const main = document.querySelector('.sig-admin-main');
    const hoverDevice = window.matchMedia('(hover: hover) and (pointer: fine)');
    let mode = null;
    let closeTimer;
    function cancelClose() { clearTimeout(closeTimer); }
    function setOpen(open, nextMode = 'click') {
      cancelClose();
      const previous = mode;
      const restoreFocus = sidebar.contains(document.activeElement) || previous === 'click';
      mode = open ? nextMode : null;
      const modal = mode === 'click';
      sidebar.classList.toggle('sig-drawer-open', open);
      backdrop.classList.toggle('sig-drawer-open', modal);
      sidebar.inert = !open;
      sidebar.setAttribute('aria-hidden', String(!open));
      toggle.setAttribute('aria-expanded', String(open));
      if (main) main.inert = modal;
      bar.classList.toggle('sig-admin-top--menu-open', open);
      bar.inert = modal;
      document.body.classList.toggle('sig-menu-open', modal);
      if (modal) sidebar.querySelector('a[href],button:not([disabled])')?.focus();
      else if (!open && restoreFocus) toggle.focus();
    }
    function scheduleClose() {
      cancelClose();
      if (mode === 'hover') closeTimer = setTimeout(() => {
        if (mode === 'hover' && !sidebar.matches(':hover') && !toggle.matches(':hover') && !sidebar.contains(document.activeElement)) setOpen(false);
      }, 220);
    }
    sidebar.inert = true;
    sidebar.setAttribute('aria-hidden', 'true');
    toggle.addEventListener('pointerenter', e => {
      if (hoverDevice.matches && e.pointerType === 'mouse' && !mode) setOpen(true, 'hover');
    });
    toggle.addEventListener('pointerleave', scheduleClose);
    sidebar.addEventListener('pointerenter', cancelClose);
    sidebar.addEventListener('pointerleave', scheduleClose);
    sidebar.addEventListener('focusout', scheduleClose);
    toggle.addEventListener('click', () => setOpen(true, 'click'));
    backdrop.addEventListener('click', () => setOpen(false));
    hoverDevice.addEventListener('change', () => { if (mode === 'hover') setOpen(false); });
    document.addEventListener('keydown', e => {
      if (toggle.getAttribute('aria-expanded') !== 'true') return;
      if (e.key === 'Escape') setOpen(false);
      if (e.key === 'Tab' && mode === 'click') {
        const items = [...sidebar.querySelectorAll('a[href],button:not([disabled])')];
        if (!items.length) return;
        if (e.shiftKey && document.activeElement === items[0]) {
          e.preventDefault();
          items.at(-1).focus();
        } else if (!e.shiftKey && document.activeElement === items.at(-1)) {
          e.preventDefault();
          items[0].focus();
        }
      }
    });
  }

})();
