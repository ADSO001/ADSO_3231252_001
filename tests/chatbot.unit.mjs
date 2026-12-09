import { test } from 'node:test';
import assert from 'node:assert/strict';
import { responder, sugerencias, resolverPestana, normalizarRol } from '../public/js/chatbot-engine.js';
const links = (q,r) => responder(q,r).actions.map(a=>a.href);
test('todas las sugerencias tienen respuestas específicas y rutas',()=>{
  for (const r of ['invitado','paciente','medico','admin','superadmin']) for (const q of sugerencias(r)) {
    const a = responder(q,r); assert.ok(!a.text.startsWith('No encontré'),`${r}: ${q}`); assert.ok(a.actions.length,`${r}: ${q}`);
  }
});
test('el paciente navega a citas, especialistas e historial',()=>{
  assert.ok(links('¿Cómo agendo una cita?', 'paciente').includes('/patientPanel#asistente-buscar'));
  assert.ok(links('Reprogramar cita','paciente').includes('/patientPanel#asistente-citas'));
  assert.ok(links('Descargar historial PDF','paciente').includes('/patientPanel#asistente-historial'));
});
test('médicos y administradores reciben accesos de su rol',()=>{
  assert.ok(links('Confirmar solicitudes','medico').includes('/medicalPanel#asistente-solicitudes'));
  assert.ok(links('Consultar mi agenda','medico').includes('/medico/mi-agenda'));
  assert.ok(links('Verificar médicos','admin').includes('/managementSpecialities'));
  assert.match(responder('¿Cómo elimino registros?','superadmin').text,/no elimina/);
  assert.match(responder('eliminar registros','admin').text,/reservada/);
});
test('invitados y roles desconocidos no reciben rutas privadas',()=>{
  assert.equal(normalizarRol('otro'),'invitado');
  assert.deepEqual(links('agendar cita','otro'),['/login','/pacientRegistration']);
  assert.ok(!links('verificar médicos','paciente').includes('/managementSpecialities'));
});
test('no inventa información clínica ni ejecuta acciones',()=>{
  assert.match(responder('qué medicamento tomo','paciente').text,/No puedo diagnosticar/);
  assert.match(responder('es una emergencia','paciente').text,/123/);
  assert.match(responder('xyz desconocido','paciente').text,/No encontré/);
  assert.match(responder('  ','paciente').text,/Escribe/);
});
test('solo abre pestañas existentes del rol y página',()=>{
  assert.equal(resolverPestana('paciente','/patientPanel','#asistente-historial'),'tabHistorial');
  assert.equal(resolverPestana('medico','/medicalPanel','#asistente-hoy'),'tabHoy');
  assert.equal(resolverPestana('invitado','/patientPanel','#asistente-citas'),null);
  assert.equal(resolverPestana('paciente','/medicalPanel','#asistente-historial'),null);
  assert.equal(resolverPestana('medico','/medicalPanel','#asistente-__proto__'),null);
});
