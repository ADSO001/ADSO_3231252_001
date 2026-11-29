(function () {
    const CANAL_SESION = 'sigcmi_sesion_channel';
    const CLAVE_LOGOUT = 'sigcmi_logout_timestamp';
    const CLAVE_SESION_ACTIVA = 'sigcmi_sesion_activa';
    const esPaginaLogin = window.location.pathname === '/login';
    const scriptActual = document.currentScript;
    const esVistaProtegida = scriptActual && scriptActual.dataset.autenticado === 'true';

    const canal = 'BroadcastChannel' in window ? new BroadcastChannel(CANAL_SESION) : null;
    let cerrandoSesion = false;

    function notificarCierreEnOtrasPestanas() {
        try {
            localStorage.setItem(CLAVE_LOGOUT, String(Date.now()));
        } catch (_) {}

        if (canal) {
            canal.postMessage({ tipo: 'LOGOUT' });
        }
    }

    function redirigirALogin(estado) {
        try {
            sessionStorage.removeItem(CLAVE_SESION_ACTIVA);
        } catch (_) {}

        if (!esPaginaLogin) {
            window.location.replace('/login' + (['inactiva', 'eliminada'].includes(estado) ? '?estado=' + estado : ''));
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

    // 2. Escuchar cierre de sesión desde otras pestañas
    window.addEventListener('storage', (event) => {
        if (event.key === CLAVE_LOGOUT && event.newValue) {
            redirigirALogin();
        }
    });

    if (canal) {
        canal.addEventListener('message', (event) => {
            if (event.data && event.data.tipo === 'LOGOUT') {
                redirigirALogin();
            }
        });
    }

    // 3. Emitir señal inmediata al pulsar Cerrar sesión dentro de la interfaz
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

    // 4. Verificar cookie contra el servidor periódicamente y al restaurar desde caché (bfcache)
    async function validarSesionActiva() {
        if (cerrandoSesion) return;
        try {
            const respuesta = await fetch('/verificar-sesion', {
                method: 'GET',
                headers: { 'Accept': 'application/json' },
                cache: 'no-store'
            });

            if (respuesta.status === 401) {
                const datos = await respuesta.json().catch(() => ({}));
                redirigirALogin(datos.estado);
            }
        } catch (_) {}
    }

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