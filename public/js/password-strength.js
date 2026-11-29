(function () {
  const REGLAS = [
    {
      id: 'length',
      texto: 'Mínimo 8 caracteres',
      validar: (val) => val.length >= 8 && val.length <= 72
    },
    {
      id: 'case',
      texto: 'Al menos una mayúscula y una minúscula',
      validar: (val) => /[A-Z]/.test(val) && /[a-z]/.test(val)
    },
    {
      id: 'number',
      texto: 'Al menos un número (0-9)',
      validar: (val) => /\d/.test(val)
    },
    {
      id: 'special',
      texto: 'Al menos un carácter especial (!@#$%&*._-)',
      validar: (val) => /[^A-Za-z0-9\s]/.test(val)
    }
  ];

  const ICONO_OJO = `
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path>
      <circle cx="12" cy="12" r="3"></circle>
    </svg>`;

  const ICONO_OJO_TACHADO = `
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"></path>
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path>
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path>
      <line x1="2" x2="22" y1="2" y2="22"></line>
    </svg>`;

  function envolverConToggle(input) {
    if (!input || input.parentElement.classList.contains('pw-input-wrap')) return;
    const wrapper = document.createElement('div');
    wrapper.className = 'pw-input-wrap';
    input.parentNode.insertBefore(wrapper, input);
    wrapper.appendChild(input);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pw-toggle-btn';
    btn.setAttribute('aria-label', 'Mostrar u ocultar contraseña');
    btn.innerHTML = ICONO_OJO;

    btn.addEventListener('click', () => {
      const esPassword = input.type === 'password';
      input.type = esPassword ? 'text' : 'password';
      btn.innerHTML = esPassword ? ICONO_OJO_TACHADO : ICONO_OJO;
    });

    wrapper.appendChild(btn);
  }

  function evaluarPassword(valor) {
    const resultados = REGLAS.map((regla) => ({
      ...regla,
      cumple: regla.validar(valor)
    }));
    const cumplidas = resultados.filter((r) => r.cumple).length;
    const esSegura = cumplidas === REGLAS.length;

    if (!valor) {
      return {
        resultados,
        esSegura: false,
        nivel: 0,
        etiqueta: 'Sin evaluar',
        color: '#e5e7eb',
        badgeBg: '#e5e7eb',
        badgeColor: '#4b5563'
      };
    }

    if (cumplidas <= 1) {
      return {
        resultados,
        esSegura: false,
        nivel: 1,
        etiqueta: 'Muy débil',
        color: '#ef4444',
        badgeBg: '#fee2e2',
        badgeColor: '#b91c1c'
      };
    }

    if (cumplidas === 2) {
      return {
        resultados,
        esSegura: false,
        nivel: 2,
        etiqueta: 'Débil',
        color: '#f97316',
        badgeBg: '#ffedd5',
        badgeColor: '#c2410c'
      };
    }

    if (cumplidas === 3) {
      return {
        resultados,
        esSegura: false,
        nivel: 3,
        etiqueta: 'Media (falta 1 requisito)',
        color: '#eab308',
        badgeBg: '#fef9c3',
        badgeColor: '#a16207'
      };
    }

    if (valor.length >= 12) {
      return {
        resultados,
        esSegura: true,
        nivel: 4,
        etiqueta: 'Muy fuerte',
        color: '#059669',
        badgeBg: '#d1fae5',
        badgeColor: '#065f46'
      };
    }

    return {
      resultados,
      esSegura: true,
      nivel: 4,
      etiqueta: 'Fuerte',
      color: '#10b981',
      badgeBg: '#d1fae5',
      badgeColor: '#065f46'
    };
  }

  function inicializarFormulario(form) {
    const inputPassword = form.querySelector('input[name="password"]');
    const inputConfirm = form.querySelector('input[name="repetir_password"], input[name="repeat_password"]');

    if (!inputPassword) return;
    if (!inputPassword.hasAttribute('data-password-strength') && !inputConfirm) return;

    envolverConToggle(inputPassword);
    if (inputConfirm) envolverConToggle(inputConfirm);

    // Ocultar texto estático antiguo si existe ("Mínimo 8 Caracteres.")
    const ayudaAntigua = inputPassword.closest('.pw-input-wrap')?.nextElementSibling;
    if (ayudaAntigua && ayudaAntigua.tagName === 'P' && /mínimo\s+\d+\s+caracteres/i.test(ayudaAntigua.textContent)) {
      ayudaAntigua.style.display = 'none';
    }

    const card = document.createElement('div');
    card.className = 'pw-meter-card';
    card.innerHTML = `
      <div class="pw-meter-header">
        <span class="pw-meter-title">Seguridad de la contraseña</span>
        <span class="pw-meter-badge">Sin evaluar</span>
      </div>
      <div class="pw-bars">
        <span class="pw-bar-segment"></span>
        <span class="pw-bar-segment"></span>
        <span class="pw-bar-segment"></span>
        <span class="pw-bar-segment"></span>
      </div>
      <ul class="pw-checklist">
        ${REGLAS.map(
          (r) => `
          <li class="pw-rule" data-rule="${r.id}">
            <span class="pw-rule-icon">•</span>
            <span>${r.texto}</span>
          </li>`
        ).join('')}
      </ul>
      <p class="pw-alert-msg hidden"></p>
    `;

    const anchorPassword = inputPassword.closest('.pw-input-wrap') || inputPassword;
    anchorPassword.insertAdjacentElement('afterend', card);

    const badge = card.querySelector('.pw-meter-badge');
    const segmentos = card.querySelectorAll('.pw-bar-segment');
    const alertaMsg = card.querySelector('.pw-alert-msg');

    let matchIndicator = null;
    if (inputConfirm) {
      matchIndicator = document.createElement('p');
      matchIndicator.className = 'pw-match-indicator hidden';
      const anchorConfirm = inputConfirm.closest('.pw-input-wrap') || inputConfirm;
      anchorConfirm.insertAdjacentElement('afterend', matchIndicator);
    }

    const actualizarConfirmacion = () => {
      if (!inputConfirm || !matchIndicator) return true;
      const p1 = inputPassword.value;
      const p2 = inputConfirm.value;

      if (!p2) {
        matchIndicator.className = 'pw-match-indicator hidden';
        return false;
      }

      if (p1 === p2) {
        matchIndicator.className = 'pw-match-indicator is-match';
        matchIndicator.textContent = '✓ Las contraseñas coinciden';
        return true;
      }

      matchIndicator.className = 'pw-match-indicator is-mismatch';
      matchIndicator.textContent = '✕ Las contraseñas no coinciden';
      return false;
    };

    const actualizarMedidor = () => {
      const estado = evaluarPassword(inputPassword.value);
      badge.textContent = estado.etiqueta;
      badge.style.backgroundColor = estado.badgeBg;
      badge.style.color = estado.badgeColor;

      segmentos.forEach((seg, idx) => {
        seg.style.backgroundColor = idx < estado.nivel ? estado.color : '#e5e7eb';
      });

      estado.resultados.forEach((r) => {
        const li = card.querySelector(`.pw-rule[data-rule="${r.id}"]`);
        const icon = li.querySelector('.pw-rule-icon');
        if (r.cumple) {
          li.classList.add('is-valid');
          icon.textContent = '✓';
        } else {
          li.classList.remove('is-valid');
          icon.textContent = '•';
        }
      });

      if (estado.esSegura) {
        card.classList.remove('is-error');
        alertaMsg.classList.add('hidden');
      }

      actualizarConfirmacion();
      return estado;
    };

    inputPassword.addEventListener('input', actualizarMedidor);
    if (inputConfirm) {
      inputConfirm.addEventListener('input', actualizarConfirmacion);
    }

    form.addEventListener('submit', (e) => {
      const estado = actualizarMedidor();
      if (!estado.esSegura) {
        e.preventDefault();
        card.classList.remove('is-error');
        void card.offsetWidth;
        card.classList.add('is-error');
        alertaMsg.textContent = 'La contraseña debe cumplir los 4 requisitos mínimos de seguridad.';
        alertaMsg.classList.remove('hidden');
        inputPassword.focus();
        return;
      }

      if (inputConfirm && inputPassword.value !== inputConfirm.value) {
        e.preventDefault();
        actualizarConfirmacion();
        inputConfirm.focus();
      }
    });
  }

  function inicializarConfirmacionDocumento(form) {
    const inputDoc = form.querySelector('input[name="numero_documento"]');
    const inputConfirmDoc = form.querySelector('input[name="confirmar_documento"]');

    if (!inputDoc || !inputConfirmDoc) return;

    const docIndicator = document.createElement('p');
    docIndicator.className = 'pw-match-indicator hidden';
    inputConfirmDoc.insertAdjacentElement('afterend', docIndicator);

    const actualizarConfirmacionDoc = () => {
      const d1 = inputDoc.value.trim();
      const d2 = inputConfirmDoc.value.trim();

      if (!d2) {
        docIndicator.className = 'pw-match-indicator hidden';
        return false;
      }

      if (d1 === d2) {
        docIndicator.className = 'pw-match-indicator is-match';
        docIndicator.textContent = '✓ El número de documento coincide';
        return true;
      }

      docIndicator.className = 'pw-match-indicator is-mismatch';
      docIndicator.textContent = '✕ Los números de documento no coinciden';
      return false;
    };

    inputDoc.addEventListener('input', actualizarConfirmacionDoc);
    inputConfirmDoc.addEventListener('input', actualizarConfirmacionDoc);

    form.addEventListener('submit', (e) => {
      if (inputDoc.value.trim() !== inputConfirmDoc.value.trim()) {
        e.preventDefault();
        actualizarConfirmacionDoc();
        inputConfirmDoc.focus();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('form').forEach((form) => {
      inicializarFormulario(form);
      inicializarConfirmacionDocumento(form);
    });
  });
})();