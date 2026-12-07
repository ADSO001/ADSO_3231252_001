import { validarUbicacionConsultorio } from './ubicacionConsultorio.js';

export const cuentaActiva = usuario => Boolean(usuario && (!usuario.estado_cuenta || usuario.estado_cuenta === 'activa'));

export function validarContacto(datos, rol) {
    const campos = [
        'telefono',
        'direccion',
        ...(rol === 'medico' ? ['direccion_consultorio'] : []),
        ...(rol === 'paciente' ? ['telefono_emergencia'] : [])
    ];
    const valores = {}, errores = [];
    for (const campo of campos) {
        const valor = typeof datos[campo] === 'string' ? datos[campo].trim() : '';
        if (campo === 'direccion') {
            if (!valor || valor.length > 200) {
                errores.push('Escribe una dirección válida (máximo 200 caracteres).');
            } else {
                valores[campo] = valor;
            }
        } else if (campo === 'direccion_consultorio') {
            if (!valor || valor.length > 255) {
                errores.push('Escribe una dirección de consultorio válida (máximo 255 caracteres).');
            } else {
                valores[campo] = valor;
            }
        } else {
            if (!/^\+?[\d ()-]+$/.test(valor) || !/\d/.test(valor) || valor.length > 255) {
                errores.push(`Escribe un número válido en ${campo === 'telefono' ? 'Teléfono' : 'Teléfono de emergencia'}.`);
            } else {
                valores[campo] = valor;
            }
        }
    }
    if (rol === 'medico' && (Object.hasOwn(datos, 'latitud_consultorio') || Object.hasOwn(datos, 'longitud_consultorio'))) {
        const ubicacion = validarUbicacionConsultorio(datos);
        if (ubicacion.error) errores.push(ubicacion.error);
        else Object.assign(valores, ubicacion.valores);
    }
    return { valores, errores };
}