import request from 'supertest';
import app from '../index.js';
import { generarId } from '../helpers/tokens.js';

describe('Pruebas de seguridad, CSRF, control de acceso y tokens', () => {
  test('Rutas privadas reales deben redirigir a /login ante accesos anónimos', async () => {
    for (const ruta of ['/adminPanel', '/medicalPanel', '/patientPanel', '/medico/mi-agenda', '/admin/configuracion']) {
      const response = await request(app).get(ruta);
      expect(response.statusCode).toBe(302);
      expect(response.headers.location).toBe('/login');
    }
  });

  test('Rutas críticas POST no deben omitir protección CSRF aunque reciban multipart/form-data', async () => {
    const rutasCriticas = [
      '/aprobar-medico/1',
      '/rechazar-medico/1',
      '/citas/00000000-0000-0000-0000-000000000000/cancelar',
      '/admin/cuentas/1/estado'
    ];

    for (const ruta of rutasCriticas) {
      const response = await request(app)
        .post(ruta)
        .set('Content-Type', 'multipart/form-data; boundary=----sigcmiBoundary')
        .send('------sigcmiBoundary--\r\n');

      expect(response.statusCode).toBe(403);
    }
  });

  test('POST /medicalRegistration sin token CSRF válido debe ser rechazado con 403 tras Multer', async () => {
    const response = await request(app)
      .post('/medicalRegistration')
      .field('nombre', 'Dr. Prueba')
      .field('email', 'prueba@test.com');

    expect(response.statusCode).toBe(403);
  });

  test('Documentos subidos en /uploads/documentos/ no deben ser accesibles sin autenticación', async () => {
    const response = await request(app).get('/uploads/documentos/3aipt28tc7o1k733gvs1.png');

    expect(response.statusCode).toBe(302);
    expect(response.headers.location).toBe('/login');
  });

  test('Las respuestas deben incluir cabeceras básicas de seguridad y ocultar X-Powered-By', async () => {
    const response = await request(app).get('/login');

    expect(response.statusCode).toBe(200);
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(response.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  });

  test('generarId debe producir tokens hexadecimales criptográficos de 48 caracteres sin colisiones', () => {
    const tokens = new Set(Array.from({ length: 50 }, () => generarId()));

    expect(tokens.size).toBe(50);
    for (const token of tokens) {
      expect(token).toMatch(/^[0-9a-f]{48}$/);
    }
  });
});
