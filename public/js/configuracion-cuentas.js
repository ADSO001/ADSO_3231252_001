(() => {
  const mensajes = {
    desactivar: {titulo:'¿Desactivar esta cuenta?', mensaje:'El usuario perderá el acceso al sistema. Sus citas e historias clínicas se conservarán. Podrás reactivar su cuenta desde Configuración.', textoConfirmar:'Desactivar cuenta'},
    reactivar: {titulo:'¿Reactivar esta cuenta?', mensaje:'El usuario podrá volver a iniciar sesión con sus credenciales, si cumple los requisitos de verificación.', textoConfirmar:'Reactivar cuenta'},
    eliminar: {titulo:'¿Eliminar esta cuenta?', mensaje:'La cuenta se borrará definitivamente. Las historias clínicas y el historial de citas se conservarán. Las citas pendientes o confirmadas se cancelarán. Esta acción no se puede deshacer.', textoConfirmar:'Eliminar cuenta', peligro:true}
  };
  document.querySelectorAll('.sig-account-action').forEach(form => {
    let autorizado=false, abierto=false;
    form.addEventListener('submit', async event => {
      if (autorizado) return;
      event.preventDefault();
      if (abierto) return;
      const boton=event.submitter || form.querySelector('button[type="submit"]');
      const opciones=mensajes[boton?.value];
      if (!opciones || typeof window.confirmarEnAplicacion !== 'function') return;
      abierto=true;
      try {
        if (await window.confirmarEnAplicacion(opciones)) {
          autorizado=true;
          form.requestSubmit(boton);
        } else boton.focus();
      } finally { abierto=false; }
    });
  });
})();
