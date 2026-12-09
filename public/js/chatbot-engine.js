/* Asistente de navegación SIGCMI. No consulta ni almacena información personal. */
const normalizar = texto => String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
const roles = ['paciente', 'medico', 'admin', 'superadmin'];
export const normalizarRol = rol => roles.includes(rol) ? rol : 'invitado';
const accion = (label, href) => ({ label, href });
const respuesta = (text, ...actions) => ({ text, actions });
const ayuda = accion('Centro de ayuda', '/help');
const paciente = '/patientPanel';
const medico = '/medicalPanel';
const citas = accion('Mis citas', `${paciente}#asistente-citas`);
const buscar = accion('Buscar especialistas', `${paciente}#asistente-buscar`);
const historial = accion('Historial clínico', `${paciente}#asistente-historial`);
const agenda = accion('Mi agenda', '/medico/mi-agenda');
const solicitudes = accion('Ver solicitudes', `${medico}#asistente-solicitudes`);
const perfil = accion('Mi perfil', '/mi-perfil');
const login = accion('Iniciar sesión', '/login');
const admin = accion('Panel administrativo', '/adminPanel');
const adminCitas = accion('Agenda de citas', '/appointmentScheduleAdmin');
const adminMedicos = accion('Médicos', '/physicianManagement');
const adminPacientes = accion('Pacientes', '/patientManagement');
const verificar = accion('Verificar médicos', '/managementSpecialities');
const cuentas = accion('Configuración de cuentas', '/admin/configuracion');
const esAdmin = rol => rol === 'admin' || rol === 'superadmin';
const opciones = {
  invitado: ['¿Cómo creo una cuenta?', 'Olvidé mi contraseña', '¿Cómo agendo una cita?', 'Necesito ayuda'],
  paciente: ['Agendar una cita', 'Reprogramar una cita', 'Descargar mi historial PDF', '¿Qué significa pendiente?'],
  medico: ['Confirmar solicitudes', 'Consultar mi agenda', 'Registrar historia clínica', 'Editar mi perfil'],
  admin: ['Ver citas agendadas', 'Verificar médicos', 'Gestionar pacientes', 'Gestionar cuentas'],
  superadmin: ['Ver citas agendadas', 'Verificar médicos', 'Gestionar cuentas', '¿Cómo elimino registros?']
};
export const sugerencias = rol => [...opciones[normalizarRol(rol)]];
const panel = rol => rol === 'paciente' ? citas : rol === 'medico' ? accion('Panel médico', medico) : esAdmin(rol) ? admin : login;
export function responder(mensaje, rolActual) {
  const rol = normalizarRol(rolActual);
  const q = normalizar(mensaje);
  const tiene = re => re.test(q);
  if (!q) return respuesta('Escribe una pregunta o elige una de las sugerencias.');
  // Orientación de seguridad; no interpretar síntomas ni ofrecer diagnósticos.
  if (tiene(/\b(urgencia|emergencia|no puedo respirar|dolor de pecho|ambulancia|suicid\w*|autolesion\w*|hacerme dano)\b/)) return respuesta('Si hay una emergencia o peligro inmediato, busca ayuda presencial y llama al servicio de emergencias de tu localidad (en Colombia, 123). Este chat no puede atender urgencias ni sustituye a un profesional.');
  if (tiene(/\b(contrasena|password|clave|restablecer|recuperar acceso|olvide mi clave)\b/)) return respuesta('Abre la página de recuperación, escribe el correo registrado y sigue el enlace que llegará a tu bandeja de entrada. Revisa también el correo no deseado. Nunca compartas tu contraseña en el chat.', accion('Recuperar contraseña', '/forgotPassword'));
  if (tiene(/\b(sintomas?|medicamentos?|dosis|recetar|que tengo|diagnosticar|tratamiento|me duele|enfermedad|fiebre|diagnostico)\b/) && !(rol === 'medico' && tiene(/\b(historia|registrar|cie 10)\b/))) return respuesta('No puedo diagnosticar enfermedades ni indicar tratamientos. Consulta a un profesional de salud. Puedo orientarte sobre cómo solicitar una cita.', rol === 'paciente' ? buscar : rol === 'invitado' ? login : ayuda);
  if (tiene(/\b(hola|buenas|buenos dias|buenas tardes|buenas noches)\b/) && q.split(' ').length <= 3) return respuesta('¡Hola! Soy el asistente de SIGCMI. Puedo ayudarte a encontrar funciones y resolver dudas sobre el sistema. Elige una pregunta sugerida o escribe la tuya.');
  if (tiene(/\b(gracias|muchas gracias)\b/) && q.split(' ').length <= 4) return respuesta('¡Con gusto! Si necesitas otra guía, puedes seguir preguntando.');
  if (tiene(/\b(registro|registrarme|registrarse|crear una cuenta|creo una cuenta|creo mi cuenta|crear cuenta|inscribirme|registracion)\b/)) return respuesta('Selecciona el tipo de cuenta, completa el formulario y confirma tu correo. Las cuentas de médicos también requieren aprobación administrativa.', accion('Registro de paciente', '/pacientRegistration'), accion('Registro de médico', '/medicalRegistration'));
  if (tiene(/\b(iniciar sesion|ingresar|login|no puedo entrar|acceder|confirmar correo)\b/)) return respuesta('Ingresa con tu correo y contraseña registrados. Si eres nuevo, confirma primero tu correo; los médicos deben esperar además la aprobación de su perfil.', login);
  if (tiene(/\b(perfil|editar mis datos|actualizar mis datos)\b/) && ['paciente','medico'].includes(rol)) return respuesta('En Mi perfil puedes consultar y actualizar los datos de contacto disponibles. Guarda los cambios al terminar.', perfil);
  if (tiene(/\b(soporte|contacto|ayuda|problema|error|no funciona)\b/) && !tiene(/\b(cita|agenda|horario|historia|pdf|medico|paciente)\b/)) return respuesta('En el Centro de ayuda encontrarás guías y preguntas frecuentes, además del contacto de soporte. No compartas datos médicos ni contraseñas en el chat.', ayuda);
  if (tiene(/\b(pendiente|confirmada|completada|cancelada|estados?)\b/) && !tiene(/\b(cuenta|eliminar)\b/)) return respuesta('Pendiente: la solicitud espera respuesta. Confirmada: el médico la aceptó. Completada: la atención ya se registró. Cancelada: la cita se canceló o fue rechazada. Consulta el estado actualizado en tu panel.', rol === 'paciente' ? citas : rol === 'medico' ? solicitudes : esAdmin(rol) ? adminCitas : login);
  if (esAdmin(rol)) {
    if (tiene(/\b(eliminar|elimino|eliminacion|borrar|borro|supresion)\b/)) return rol === 'superadmin' ? respuesta('Las acciones de eliminación están disponibles en las vistas de gestión correspondientes y requieren confirmación. Revisa cuidadosamente el registro antes de confirmar; el asistente no elimina información.', admin, cuentas) : respuesta('La eliminación definitiva de registros está reservada al superadministrador. Desde configuración puedes gestionar los estados de cuenta permitidos.', cuentas);
    if (tiene(/\b(verificar|aprobar|rechazar|aprobacion|validar|especialidades)\b/)) return respuesta('Abre Verificar médicos para revisar las solicitudes de registro profesional y aprobarlas o rechazarlas según corresponda.', verificar);
    if (tiene(/\b(cuentas?|configuracion|inactivar|reactivar)\b/)) return respuesta('En Configuración puedes consultar las cuentas y gestionar sus estados según tus permisos.', cuentas);
    if (tiene(/\b(archivadas?|archivos|historial|historia|historias|pdf)\b/)) return respuesta('En Pacientes puedes abrir el expediente correspondiente. Las historias conservadas de cuentas eliminadas se consultan desde Historias archivadas.', adminPacientes, accion('Historias archivadas', '/admin/historias-archivadas'));
    if (tiene(/\b(horarios?|disponibilidad)\b/)) return respuesta('Abre Horarios para consultar la agenda de los especialistas.', accion('Horarios médicos', '/doctorsHours'));
    if (tiene(/\b(citas?|agenda|agendadas)\b/)) return respuesta('En Agenda de citas puedes consultar las citas registradas en el sistema y revisar los estados disponibles.', adminCitas);
    if (tiene(/\b(pacientes?)\b/)) return respuesta('En Pacientes puedes buscar usuarios y abrir el detalle de su expediente.', adminPacientes);
    if (tiene(/\b(medicos?|especialistas?)\b/)) return respuesta('En Médicos puedes consultar los profesionales registrados y acceder a sus agendas.', adminMedicos);
  }
  if (rol === 'medico') {
    if (tiene(/\b(historial|historia|historias|pdf|firma|cie 10|atender|atencion)\b/)) return respuesta('Desde el panel, abre una cita confirmada y pulsa Atender Paciente. Completa los campos clínicos y registra tu firma para finalizar. Para consultar o descargar una historia ya guardada, abre la pestaña Historial clínico.', accion('Panel médico', medico), accion('Ver historial', `${medico}#asistente-historial`));
    if (tiene(/\b(confirmar|confirmo|rechazar|rechazo|solicitudes|solicitud|aprobar)\b/)) return respuesta('Abre Solicitudes en el panel médico. Revisa la cita y selecciona Confirmar o Rechazar. El sistema gestionará la notificación correspondiente.', solicitudes);
    if (tiene(/\b(reprogramar|cancelar|cambiar cita)\b/)) return respuesta('Desde el panel médico, localiza una cita activa y utiliza la acción de reprogramación o cancelación disponible. Confirma el cambio en la interfaz del sistema.', accion('Panel médico', medico));
    if (tiene(/\b(agenda|horarios?|citas?|disponibilidad|hoy|proximas)\b/)) return respuesta('Consulta Mi agenda para ver la programación semanal. En el panel puedes revisar las solicitudes y las citas de hoy o próximas.', agenda, accion('Citas de hoy', `${medico}#asistente-hoy`));
  }
  if (rol === 'paciente') {
    if (tiene(/\b(historial|historia|historias|pdf|resultados|descargar)\b/)) return respuesta('Abre Historial clínico en tu panel. Allí puedes seleccionar Ver historia completa o PDF en cada atención que el médico haya registrado.', historial);
    if (tiene(/\b(reprogramar|reprogramo|reprogramacion|cambiar|mover|otra fecha|otro horario)\b/)) return respuesta('En Mis citas, selecciona Reprogramar en la cita correspondiente. Escoge un horario disponible y confirma el cambio.', citas);
    if (tiene(/\b(cancelar|cancelo|cancelacion|anular)\b/)) return respuesta('En Mis citas, localiza la cita activa, selecciona Cancelar y confirma la acción. El chatbot no realiza la cancelación por ti.', citas);
    if (tiene(/\b(gris|horarios?|disponibilidad|no hay citas)\b/)) return respuesta('Los horarios no disponibles pueden estar fuera de la jornada, ocupados, en el pasado o dentro de las próximas 12 horas. Selecciona un especialista y revisa los bloques disponibles.', buscar);
    if (tiene(/\b(agendar|agendo|agendamiento|reservar|reservo|pedir|solicitar|buscar|especialistas?|medicos?|nueva cita|sacar cita)\b/)) return respuesta('En Buscar especialistas, selecciona una especialidad y un médico. Pulsa Ver Horarios y Agendar, elige un horario disponible y confirma tu solicitud. Podrás seguir el estado en Mis citas.', buscar, citas);
    if (tiene(/\b(citas?|agenda|consulta)\b/)) return respuesta('Abre Mis citas para consultar las solicitudes, estados y acciones disponibles de tus citas.', citas);
  }
  if (rol === 'invitado' && tiene(/\b(citas?|agendar|reservar|historial|historia|pdf|agenda|perfil|especialistas?)\b/)) return respuesta('Para consultar citas, agendar o acceder a información personal, primero inicia sesión con tu cuenta. Si aún no tienes una, regístrate como paciente.', login, accion('Crear cuenta de paciente', '/pacientRegistration'));
  if (tiene(/\b(panel|inicio|volver)\b/)) return respuesta('Puedes regresar a tu pantalla principal desde este acceso.', panel(rol));
  return respuesta('No encontré una respuesta específica. Prueba con una pregunta más corta sobre citas, cuentas, horarios o las funciones de tu panel. También puedes consultar el Centro de ayuda.', ayuda);
}

// Únicamente pestañas existentes y permitidas para el rol de la página.
const tabs = {
  paciente: { path: paciente, map: { citas: 'tabCitas', buscar: 'tabBuscar', historial: 'tabHistorial' } },
  medico: { path: medico, map: { solicitudes: 'tabSolicitudes', hoy: 'tabHoy', proximas: 'tabProximas', historial: 'tabHistorial' } }
};
export function resolverPestana(rol, path, hash) {
  const config = tabs[normalizarRol(rol)];
  if (!config || config.path !== path || !hash.startsWith('#asistente-')) return null;
  const key = hash.slice('#asistente-'.length);
  return Object.hasOwn(config.map, key) ? config.map[key] : null;
}
