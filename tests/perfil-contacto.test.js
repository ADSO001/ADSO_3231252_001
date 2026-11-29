import { validarContacto, cuentaActiva } from '../helpers/estadoCuenta.js';

test('solo permite datos de contacto del paciente', () => {
    const { valores, errores } = validarContacto({telefono:'3001234567',direccion:'Calle 10',telefono_emergencia:'3101234567',rol:'admin',email:'otro@example.com',numero_documento:'999'},'paciente');
    expect(errores).toEqual([]);
    expect(valores).toEqual({telefono:'3001234567',direccion:'Calle 10',telefono_emergencia:'3101234567'});
});
test('protege credenciales del médico y valida teléfono', () => {
    const { valores, errores } = validarContacto({telefono:'abc',direccion:'Calle 10',especialidad:'Otra',tarjeta_profesional:'999'},'medico');
    expect(errores.length).toBeGreaterThan(0);
    expect(valores).toEqual({direccion:'Calle 10'});
});
test('cuentas inactivas y eliminadas no son activas', () => {
    expect(cuentaActiva({estado_cuenta:'inactiva'})).toBe(false);
    expect(cuentaActiva({estado_cuenta:'eliminada'})).toBe(false);
    expect(cuentaActiva({estado_cuenta:'activa'})).toBe(true);
});
test('acepta teléfonos sin el antiguo límite de 7 a 15 dígitos', () => {
    const {errores,valores}=validarContacto({telefono:'12345678901234567890',direccion:'Calle 10',telefono_emergencia:'12345'},'paciente');
    expect(errores).toEqual([]);
    expect(valores.telefono).toBe('12345678901234567890');
});
