export const cuentaActiva = usuario => Boolean(usuario && (!usuario.estado_cuenta || usuario.estado_cuenta === 'activa'));
export function validarContacto(datos, rol) {
    const campos = ['telefono', 'direccion', ...(rol === 'paciente' ? ['telefono_emergencia'] : [])];
    const valores = {}, errores = [];
    for (const campo of campos) {
        const valor = typeof datos[campo] === 'string' ? datos[campo].trim() : '';
        if (campo === 'direccion' ? !valor || valor.length > 200 : !/^\+?[\d ()-]+$/.test(valor) || !/\d/.test(valor) || valor.length > 255) {
            errores.push(campo === 'direccion' ? 'Escribe una dirección válida (máximo 200 caracteres).' : `Escribe un número válido en ${campo === 'telefono' ? 'Teléfono' : 'Teléfono de emergencia'}.`);
        } else valores[campo] = valor;
    }
    return { valores, errores };
}
