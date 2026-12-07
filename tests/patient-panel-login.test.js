import { jest } from '@jest/globals';
import request from 'supertest';
import app from '../app.js';
import { Usuario, Cita, HistoriaClinica } from '../models/index.js';
import { obtenerFechaHoyBogotaISO } from '../helpers/citasVencidas.js';

const paciente = {
    id: 42, nombre: 'Paciente', apellido: 'Prueba', rol: 'paciente',
    email: 'paciente@example.com', confirmado: true, estado_cuenta: 'activa',
    verificarPassword: async password => password === 'Prueba123!'
};

beforeEach(() => {
    process.env.JWT_SECRET ||= 'test-patient-secret';
    jest.spyOn(Usuario, 'findOne').mockResolvedValue(paciente);
    jest.spyOn(Usuario, 'findByPk').mockResolvedValue(paciente);
    jest.spyOn(Usuario, 'findAll').mockResolvedValue([]);
    jest.spyOn(Cita, 'update').mockResolvedValue([0]);
    jest.spyOn(Cita, 'findAll').mockResolvedValue([]);
    jest.spyOn(HistoriaClinica, 'findAll').mockResolvedValue([]);
});
afterEach(() => jest.restoreAllMocks());

async function iniciarSesion(password = 'Prueba123!') {
    const agent = request.agent(app);
    const login = await agent.get('/login');
    expect(login.statusCode).toBe(200);
    const token = login.text.match(/name="_csrf" value="([^"]+)"/)[1];
    const respuesta = await agent.post('/login').type('form').send({
        email: paciente.email, password, _csrf: token
    });
    return { agent, respuesta };
}

test('un paciente confirmado inicia sesión y carga el panel vacío', async () => {
    const { agent, respuesta } = await iniciarSesion();
    expect(respuesta.statusCode).toBe(302);
    expect(respuesta.headers.location).toBe('/patientPanel');
    const panel = await agent.get('/patientPanel');
    expect(panel.statusCode).toBe(200);
    expect(panel.text).toContain('Portal del Paciente');
    expect(panel.text).toContain('No tienes citas programadas');
});

test('un fallo al cancelar citas vencidas no bloquea el panel ni muestra citas pasadas o canceladas', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    Cita.update.mockRejectedValue(new Error('Fallo simulado de PostgreSQL'));
    Cita.findAll.mockResolvedValue([
        { id: 'a', fecha: obtenerFechaHoyBogotaISO(), hora: '09:00', estado: 'confirmada', motivo: 'Cita visible', medico: null },
        { id: 'b', fecha: '2000-01-01', estado: 'pendiente', motivo: 'Cita antigua' },
        { id: 'c', fecha: obtenerFechaHoyBogotaISO(), estado: 'cancelada', motivo: 'Cita oculta' }
    ]);
    HistoriaClinica.findAll.mockResolvedValue([{ id: 'h', fecha_elaboracion: new Date(), motivo: 'Registro de prueba', diagnostico_principal: 'Historia visible' }]);
    const { agent, respuesta } = await iniciarSesion();
    expect(respuesta.statusCode).toBe(302);
    const panel = await agent.get('/patientPanel');
    expect(panel.statusCode).toBe(200);
    expect(panel.text).toContain('Cita visible');
    expect(panel.text).toContain('Historia visible');
    expect(panel.text).not.toContain('Cita antigua');
    expect(panel.text).not.toContain('Cita oculta');
});

test('una contraseña incorrecta sigue impidiendo el acceso', async () => {
    const { agent, respuesta } = await iniciarSesion('incorrecta');
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.text).toContain('Contraseña incorrecta');
    const panel = await agent.get('/patientPanel');
    expect(panel.headers.location).toBe('/login');
});
