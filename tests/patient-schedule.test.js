import { jest } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app.js';
import { Usuario, Cita } from '../models/index.js';

const paciente = {id:42,rol:'paciente',estado_cuenta:'activa'};
const medico = {id:7,nombre:'Medico',apellido:'Prueba',especialidad:'Medicina general',precio_consulta:50000,horarios:'Lunes a viernes, 8:00 a. m. - 5:00 p. m.',direccion_consultorio:'Consultorio de prueba'};
const cookie = () => `_token=${jwt.sign({id:paciente.id},process.env.JWT_SECRET)}`;
beforeEach(() => {
  process.env.JWT_SECRET ||= 'agenda-test-secret';
  jest.spyOn(Usuario,'findByPk').mockResolvedValue(paciente);
  jest.spyOn(Usuario,'findAll').mockResolvedValue([medico]);
  jest.spyOn(Cita,'findAll').mockResolvedValue([]);
});
afterEach(() => jest.restoreAllMocks());

test('el paciente puede abrir la agenda seleccionada y ver bloques de reserva', async () => {
  const r = await request(app).get('/paciente/agendar?medicoId=7&fecha=2099-01-05').set('Cookie',cookie());
  expect(r.statusCode).toBe(200);
  expect(r.text).toContain('Reservar');
  expect(r.text).toContain('Consultorio de prueba');
  expect(Cita.findAll.mock.calls[0][0].attributes).toEqual(['id','fecha','hora']);
});
test('un fallo en la consulta no redirige ni permite reservar sin verificar', async () => {
  jest.spyOn(console,'error').mockImplementation(() => {});
  Cita.findAll.mockRejectedValue(new Error('Fallo simulado'));
  const r = await request(app).get('/paciente/agendar?medicoId=7').set('Cookie',cookie());
  expect(r.statusCode).toBe(200);
  expect(r.text).toContain('No fue posible consultar los horarios');
  expect(r.text).not.toContain('onclick="abrirModalAgendar');
});
