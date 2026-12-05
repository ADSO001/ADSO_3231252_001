(function () {
    const CANAL_SESION = 'sigcmi_sesion_channel';
    const CLAVE_LOGOUT = 'sigcmi_logout_timestamp';
    const CLAVE_SESION_ACTIVA = 'sigcmi_sesion_activa';
    const CLAVE_ACTIVIDAD = 'sigcmi_ultima_actividad';

    const esPaginaLogin = window.location.pathname === '/login';
    const scriptActual = document.currentScript;
    const esVistaProtegida = scriptActual && scriptActual.dataset.autenticado === 'true';
    const rolUsuario = (scriptActual && scriptActual.dataset.rol ? scriptActual.dataset.rol : '').toLowerCase();

    const ES_STAFF = ['medico', 'admin', 'superadmin'].includes(rolUsuario);
    const TIEMPO_LIMITE_MS = ES_STAFF ? 15 * 60 * 1000 : 25 * 60 * 1000;
    const TIEMPO_AVISO_MS = 3 * 60 * 1000; // Aviso 3 minutos antes del cierre

    const canal = 'BroadcastChannel' in window ? new BroadcastChannel(CANAL_SESION) : null;
    let cerrandoSesion = false;

    function notificarCierreEnOtrasPestanas(motivo = '') {
        try {
            localStorage.removeItem(CLAVE_ACTIVIDAD);
            localStorage.setItem(CLAVE_LOGOUT, JSON.stringify({ ts: Date.now(), motivo }));
        } catch (_) {}

        if (canal) {
            canal.postMessage({ tipo: 'LOGOUT', motivo });
        }
    }

    function redirigirALogin(estado, motivo) {
        try {
            sessionStorage.removeItem(CLAVE_SESION_ACTIVA);
            localStorage.removeItem(CLAVE_ACTIVIDAD);
        } catch (_) {}

        if (!esPaginaLogin) {
            const params = new URLSearchParams();
            if (['inactiva', 'eliminada'].includes(estado)) params.set('estado', estado);
            if (motivo === 'inactividad') params.set('motivo', 'inactividad');
            const query = params.toString();
            window.location.replace('/login' + (query ? '?' + query : ''));
        }
    }

    function forzarCierreSesionPorRetroceso() {
        if (cerrandoSesion) return;
        cerrandoSesion = true;

        // Ocultar inmediatamente el contenido para evitar destellos de datos privados
        if (document.documentElement) {
            document.documentElement.style.visibility = 'hidden';
        }

        try {
            sessionStorage.removeItem(CLAVE_SESION_ACTIVA);
        } catch (_) {}

        notificarCierreEnOtrasPestanas();
        window.location.replace('/cerrar-sesion');
    }

    function cerrarSesionPorInactividad() {
        if (cerrandoSesion) return;
        cerrandoSesion = true;

        if (document.documentElement) {
            document.documentElement.style.visibility = 'hidden';
        }

        try {
            sessionStorage.removeItem(CLAVE_SESION_ACTIVA);
        } catch (_) {}

        notificarCierreEnOtrasPestanas('inactividad');
        window.location.replace('/cerrar-sesion?motivo=inactividad');
    }

    function esNavegacionHistorial(event) {
        if (event && event.persisted) return true;
        try {
            const entradas = performance.getEntriesByType('navigation');
            if (entradas && entradas.length > 0 && entradas[0].type === 'back_forward') {
                return true;
            }
        } catch (_) {}
        return false;
    }

    // Al llegar al login: si quedó una sesión activa previa (ej. retroceso directo hacia /login), destruir cookie en servidor
    if (esPaginaLogin) {
        let teniaSesionActiva = false;
        try {
            teniaSesionActiva = sessionStorage.getItem(CLAVE_SESION_ACTIVA) === '1';
            sessionStorage.removeItem(CLAVE_SESION_ACTIVA);
            localStorage.removeItem(CLAVE_ACTIVIDAD);
        } catch (_) {}

        notificarCierreEnOtrasPestanas();

        if (teniaSesionActiva) {
            window.location.replace('/cerrar-sesion');
        }
        return;
    }

    // En vistas públicas (registro, recuperar contraseña, etc.) no aplicar bloqueo de sesión
    if (!esVistaProtegida) {
        return;
    }

    // Si el usuario llegó a una vista protegida usando las flechas Atrás/Adelante del navegador, cerrar sesión
    if (esNavegacionHistorial()) {
        forzarCierreSesionPorRetroceso();
        return;
    }

    try {
        sessionStorage.setItem(CLAVE_SESION_ACTIVA, '1');
    } catch (_) {}

    // 1. Bloqueo de flechas del navegador mediante History API
    const obtenerHashActual = () => {
        const href = window.location.href;
        const indiceHash = href.indexOf('#');
        return indiceHash !== -1 ? href.slice(indiceHash) : '';
    };

    let hashActual = obtenerHashActual();

    function instalarCandadoHistorial() {
        try {
            window.history.replaceState({ sigcmiGuard: 'base' }, '', window.location.href);
            window.history.pushState({ sigcmiGuard: 'active' }, '', window.location.href);
        } catch (_) {}
    }

    instalarCandadoHistorial();

    window.addEventListener('hashchange', () => {
        hashActual = obtenerHashActual();
        try {
            window.history.pushState({ sigcmiGuard: 'active' }, '', window.location.href);
        } catch (_) {}
    });

    window.addEventListener('popstate', (event) => {
        const nuevoHash = obtenerHashActual();

        // Permitir anclas internas de la interfaz (#modal, #, etc.) sin cerrar sesión
        if (nuevoHash !== hashActual) {
            hashActual = nuevoHash;
            try {
                window.history.pushState({ sigcmiGuard: 'active' }, '', window.location.href);
            } catch (_) {}
            return;
        }

        // Si se presionó la flecha Atrás del navegador, cerrar sesión automáticamente
        if (!event.state || event.state.sigcmiGuard !== 'active') {
            forzarCierreSesionPorRetroceso();
        }
    });

    // 2. Control de inactividad por rol y modal con cuenta regresiva de 3 minutos
    let ultimaActividad = Date.now();
    let ultimoRegistroLocal = 0;
    let huboActividadParaBackend = true;
    let modalAbierto = false;
    let overlayEl = null;
    let timerEl = null;

    function sincronizarActividadGlobal(timestamp, difundir = true) {
        ultimaActividad = timestamp;
        try {
            localStorage.setItem(CLAVE_ACTIVIDAD, String(timestamp));
        } catch (_) {}

        if (difundir && canal) {
            canal.postMessage({ tipo: 'ACTIVIDAD', ts: timestamp });
        }
    }

    function obtenerUltimaActividadGlobal() {
        try {
            const guardada = Number(localStorage.getItem(CLAVE_ACTIVIDAD) || 0);
            if (guardada > ultimaActividad) {
                ultimaActividad = guardada;
            }
        } catch (_) {}
        return ultimaActividad;
    }

    sincronizarActividadGlobal(ultimaActividad, true);

    function inyectarEstilosModal() {
        if (document.getElementById('sig-idle-styles')) return;
        const style = document.createElement('style');
        style.id = 'sig-idle-styles';
        style.textContent = `
            .sig-idle-overlay {
                position: fixed;
                inset: 0;
                background: rgba(15, 23, 42, 0.6);
                backdrop-filter: blur(4px);
                z-index: 99999;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 16px;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            }
            .sig-idle-overlay.hidden { display: none; }
            .sig-idle-card {
                width: 100%;
                max-width: 420px;
                background: #ffffff;
                color: #0f172a;
                border: 1px solid #e2e8f0;
                border-radius: 16px;
                padding: 26px 24px;
                box-shadow: 0 24px 48px -12px rgba(15, 23, 42, 0.3);
                text-align: center;
                animation: sigIdlePop 0.18s ease-out;
            }
            html[data-sig-theme="dark"] .sig-idle-card {
                background: #1e2532;
                color: #f0f3f8;
                border-color: #334155;
            }
            @keyframes sigIdlePop {
                from { opacity: 0; transform: scale(0.95) translateY(8px); }
                to { opacity: 1; transform: scale(1) translateY(0); }
            }
            .sig-idle-badge {
                width: 54px;
                height: 54px;
                margin: 0 auto 14px;
                border-radius: 9999px;
                background: #fef3c7;
                color: #b45309;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 24px;
                font-weight: 700;
            }
            html[data-sig-theme="dark"] .sig-idle-badge {
                background: rgba(245, 158, 11, 0.18);
                color: #fbbf24;
            }
            .sig-idle-title {
                margin: 0 0 8px;
                font-size: 19px;
                font-weight: 700;
            }
            .sig-idle-text {
                margin: 0 0 16px;
                font-size: 14px;
                line-height: 1.5;
                color: #475569;
            }
            html[data-sig-theme="dark"] .sig-idle-text {
                color: #94a3b8;
            }
            .sig-idle-timer {
                display: inline-block;
                padding: 8px 20px;
                margin-bottom: 20px;
                border-radius: 10px;
                background: #f1f5f9;
                color: #0f172a;
                font-size: 26px;
                font-weight: 800;
                letter-spacing: 0.05em;
                font-variant-numeric: tabular-nums;
            }
            html[data-sig-theme="dark"] .sig-idle-timer {
                background: #141922;
                color: #f8fafc;
                border: 1px solid #334155;
            }
            .sig-idle-actions {
                display: flex;
                gap: 10px;
                justify-content: center;
            }
            .sig-idle-btn-primary {
                flex: 1;
                padding: 11px 16px;
                border: none;
                border-radius: 9px;
                background: #111827;
                color: #ffffff;
                font-size: 14px;
                font-weight: 700;
                cursor: pointer;
                transition: background-color 0.15s;
            }
            .sig-idle-btn-primary:hover { background: #1f2937; }
            html[data-sig-theme="dark"] .sig-idle-btn-primary {
                background: #2563eb;
            }
            html[data-sig-theme="dark"] .sig-idle-btn-primary:hover {
                background: #1d4ed8;
            }
            .sig-idle-btn-secondary {
                padding: 11px 16px;
                border: 1px solid #cbd5e1;
                border-radius: 9px;
                background: transparent;
                color: #334155;
                font-size: 14px;
                font-weight: 600;
                cursor: pointer;
                transition: background-color 0.15s;
            }
            .sig-idle-btn-secondary:hover { background: #f1f5f9; }
            html[data-sig-theme="dark"] .sig-idle-btn-secondary {
                border-color: #475569;
                color: #cbd5e1;
            }
            html[data-sig-theme="dark"] .sig-idle-btn-secondary:hover {
                background: #283142;
            }
        `;
        document.head.appendChild(style);
    }

    function asegurarModalInactividad() {
        if (overlayEl) return;
        inyectarEstilosModal();

        overlayEl = document.createElement('div');
        overlayEl.className = 'sig-idle-overlay hidden';
        overlayEl.setAttribute('role', 'dialog');
        overlayEl.setAttribute('aria-modal', 'true');
        overlayEl.setAttribute('aria-labelledby', 'sigIdleTitle');

        overlayEl.innerHTML = `
            <div class="sig-idle-card">
                <div class="sig-idle-badge" aria-hidden="true">⏳</div>
                <h2 id="sigIdleTitle" class="sig-idle-title">Tu sesión está por expirar</h2>
                <p class="sig-idle-text">Por seguridad y protección de los datos clínicos, tu sesión se cerrará automáticamente por inactividad en:</p>
                <div id="sigIdleCountdown" class="sig-idle-timer">03:00</div>
                <div class="sig-idle-actions">
                    <button type="button" id="sigIdleExitBtn" class="sig-idle-btn-secondary">Cerrar sesión</button>
                    <button type="button" id="sigIdleContinueBtn" class="sig-idle-btn-primary">Continuar sesión</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlayEl);
        timerEl = document.getElementById('sigIdleCountdown');

        document.getElementById('sigIdleContinueBtn').addEventListener('click', () => {
            renovarSesionManual();
        });

        document.getElementById('sigIdleExitBtn').addEventListener('click', () => {
            try {
                sessionStorage.removeItem(CLAVE_SESION_ACTIVA);
            } catch (_) {}
            notificarCierreEnOtrasPestanas();
            window.location.replace('/cerrar-sesion');
        });
    }

    function formatearCuentaRegresiva(ms) {
        const totalSeg = Math.max(0, Math.ceil(ms / 1000));
        const min = String(Math.floor(totalSeg / 60)).padStart(2, '0');
        const seg = String(totalSeg % 60).padStart(2, '0');
        return `${min}:${seg}`;
    }

    function mostrarModalInactividad(restanteMs) {
        asegurarModalInactividad();
        if (timerEl) timerEl.textContent = formatearCuentaRegresiva(restanteMs);
        if (!modalAbierto) {
            overlayEl.classList.remove('hidden');
            modalAbierto = true;
            document.getElementById('sigIdleContinueBtn')?.focus();
        }
    }

    function ocultarModalInactividad() {
        if (overlayEl && modalAbierto) {
            overlayEl.classList.add('hidden');
            modalAbierto = false;
        }
    }

    function renovarSesionManual() {
        const ahora = Date.now();
        sincronizarActividadGlobal(ahora, true);
        huboActividadParaBackend = true;
        ocultarModalInactividad();
        validarSesionActiva();
    }

    function registrarInteraccionUsuario() {
        // Una vez abierto el aviso de 3 minutos, exige clic explícito en "Continuar sesión"
        if (modalAbierto || cerrandoSesion) return;

        const ahora = Date.now();
        if (ahora - ultimoRegistroLocal < 1000) return;

        ultimoRegistroLocal = ahora;
        huboActividadParaBackend = true;
        sincronizarActividadGlobal(ahora, true);
    }

    ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'].forEach((evento) => {
        window.addEventListener(evento, registrarInteraccionUsuario, { passive: true });
    });

    // 3. Escuchar cierre de sesión o actividad desde otras pestañas
    window.addEventListener('storage', (event) => {
        if (event.key === CLAVE_LOGOUT && event.newValue) {
            let motivo = '';
            try {
                motivo = JSON.parse(event.newValue)?.motivo || '';
            } catch (_) {}
            redirigirALogin('', motivo);
            return;
        }

        if (event.key === CLAVE_ACTIVIDAD && event.newValue) {
            const ts = Number(event.newValue);
            if (ts > ultimaActividad) {
                ultimaActividad = ts;
                if (TIEMPO_LIMITE_MS - (Date.now() - ultimaActividad) > TIEMPO_AVISO_MS) {
                    ocultarModalInactividad();
                }
            }
        }
    });

    if (canal) {
        canal.addEventListener('message', (event) => {
            if (!event.data) return;
            if (event.data.tipo === 'LOGOUT') {
                redirigirALogin('', event.data.motivo || '');
            } else if (event.data.tipo === 'ACTIVIDAD' && event.data.ts > ultimaActividad) {
                ultimaActividad = event.data.ts;
                if (TIEMPO_LIMITE_MS - (Date.now() - ultimaActividad) > TIEMPO_AVISO_MS) {
                    ocultarModalInactividad();
                }
            }
        });
    }

    // 4. Emitir señal inmediata al pulsar Cerrar sesión dentro de la interfaz
    document.addEventListener('click', (event) => {
        const enlace = event.target.closest('a[href="/cerrar-sesion"]');
        if (enlace) {
            try {
                sessionStorage.removeItem(CLAVE_SESION_ACTIVA);
            } catch (_) {}
            notificarCierreEnOtrasPestanas();
        }
    });

    document.addEventListener('submit', (event) => {
        const form = event.target;
        if (form && form.action && form.action.includes('/cerrar-sesion')) {
            try {
                sessionStorage.removeItem(CLAVE_SESION_ACTIVA);
            } catch (_) {}
            notificarCierreEnOtrasPestanas();
        }
    });

    // 5. Verificar cookie contra el servidor periódicamente y al restaurar desde caché (bfcache)
    async function validarSesionActiva() {
        if (cerrandoSesion) return;

        const marcarActivo = huboActividadParaBackend;
        huboActividadParaBackend = false;

        try {
            const url = marcarActivo ? '/verificar-sesion?activo=1' : '/verificar-sesion';
            const respuesta = await fetch(url, {
                method: 'GET',
                headers: { 'Accept': 'application/json' },
                cache: 'no-store'
            });

            if (respuesta.status === 401) {
                const datos = await respuesta.json().catch(() => ({}));
                redirigirALogin(datos.estado, datos.motivo);
            }
        } catch (_) {}
    }

    // Revisar cada segundo el temporizador local de inactividad
    window.setInterval(() => {
        if (cerrandoSesion) return;

        const actividadReciente = obtenerUltimaActividadGlobal();
        const restanteMs = TIEMPO_LIMITE_MS - (Date.now() - actividadReciente);

        if (restanteMs <= 0) {
            cerrarSesionPorInactividad();
        } else if (restanteMs <= TIEMPO_AVISO_MS) {
            mostrarModalInactividad(restanteMs);
        } else if (modalAbierto) {
            ocultarModalInactividad();
        }
    }, 1000);

    validarSesionActiva();
    window.setInterval(() => {
        if (document.visibilityState === 'visible') validarSesionActiva();
    }, 5000);

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            validarSesionActiva();
        }
    });

    window.addEventListener('pageshow', (event) => {
        if (esNavegacionHistorial(event)) {
            forzarCierreSesionPorRetroceso();
        }
    });
})();