import request from 'supertest';
import app from '../index.js';

describe('Favicon corporativo SIGCMI', () => {
  test('GET /favicon.ico responde 200 con favicon PNG circular de fondo blanco', async () => {
    const response = await request(app).get('/favicon.ico');

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toMatch(/image\/png/);
    // Byte 25 del encabezado IHDR de PNG: color_type 6 = RGBA (círculo blanco opaco con exterior transparente)
    expect(response.body[25]).toBe(6);
  });

  test('Las vistas sin etiqueta rel="icon" reciben automáticamente /img/favicon.png', async () => {
    const response = await request(app).get('/login');

    expect(response.statusCode).toBe(200);
    expect(response.text).toContain('<link rel="icon" href="/img/favicon.png" type="image/png">');
  });

  test('Las vistas con etiqueta propia usan /img/favicon.png sin duplicarla ni referenciar icono.png', async () => {
    const response = await request(app).get('/help');

    expect(response.statusCode).toBe(200);
    expect(response.text).not.toContain('icono.png');
    const matches = response.text.match(/<link[^>]+rel="icon"[^>]*>/gi) || [];
    expect(matches).toHaveLength(1);
    expect(matches[0]).toContain('/img/favicon.png');
  });
});
