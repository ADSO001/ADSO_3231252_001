import test from 'node:test';
import assert from 'node:assert/strict';
import { obtenerHorarioMedico, obtenerFranjasDia, construirSemanaAgenda, fechaBogotaISO } from '../helpers/agendaPaciente.js';
const ahoraMs = Date.parse('2026-12-07T00:43:00Z');
test('domingo en Colombia: abre la semana siguiente con disponibilidad', () => {
  assert.equal(fechaBogotaISO(ahoraMs), '2026-12-06');
  const horario = obtenerHorarioMedico({horarios:'Lunes a viernes, 8:00 a. m. - 5:00 p. m.'});
  assert.equal(horario[4].fin,'17:00');
  assert.equal(horario[5].activo,false);
  const s = construirSemanaAgenda({ahoraMs,horario});
  assert.equal(s.diasSemana[0].fechaISO,'2026-12-07');
  assert.equal(s.fechaAnterior,'2026-11-30');
  assert.equal(s.horasGrilla.length,9);
});
test('navegación semanal explícita y fechas inválidas', () => {
  const horario = obtenerHorarioMedico({});
  assert.equal(construirSemanaAgenda({ahoraMs,horario,fecha:'2026-12-14'}).diasSemana[0].fechaISO,'2026-12-14');
  assert.equal(construirSemanaAgenda({ahoraMs,horario,fecha:'2026-11-30'}).diasSemana[0].fechaISO,'2026-11-30');
  assert.equal(construirSemanaAgenda({ahoraMs,horario,fecha:'2026-02-31'}).diasSemana[0].fechaISO,'2026-12-07');
});
test('horarios JSON y franjas discontinuas, incluidos horarios fuera de la antigua grilla', () => {
  const horario = obtenerHorarioMedico({horarios_detalle:JSON.stringify({0:{activo:true,franjas:[{inicio:'05:30',fin:'07:30'},{inicio:'22:00',fin:'23:00'}]}})});
  assert.equal(obtenerFranjasDia(horario[0]).length,2);
  assert.deepEqual(construirSemanaAgenda({ahoraMs,horario}).horasGrilla,['05:30','06:30','22:00']);
});
test('horario explícitamente vacío o inválido no genera reservas ficticias', () => {
  const horario = obtenerHorarioMedico({horarios:'Sin horarios definidos'});
  assert.deepEqual(construirSemanaAgenda({ahoraMs,horario}).horasGrilla,[]);
  assert.deepEqual(obtenerFranjasDia({activo:true,franjas:[null,{inicio:'18:00',fin:'08:00'}]}),[]);
});
