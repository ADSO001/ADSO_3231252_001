// Solo se guardan coordenadas del consultorio público, nunca de la residencia.
export function validarUbicacionConsultorio(datos = {}) {
    const lat = datos.latitud_consultorio;
    const lng = datos.longitud_consultorio;
    const vacio = valor => valor == null || (typeof valor === 'string' && !valor.trim());
    const numero = valor => (typeof valor === 'number' || (typeof valor === 'string' && /^-?\d+(?:\.\d+)?$/.test(valor.trim()))) ? Number(valor) : NaN;
    if (vacio(lat) && vacio(lng)) return { valores: { latitud_consultorio: null, longitud_consultorio: null }, error: null };
    const a = numero(lat), b = numero(lng);
    if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 85.05112878 || Math.abs(b) > 180) {
        return { valores: {}, error: 'Selecciona una ubicación válida del consultorio en el mapa.' };
    }
    return { valores: { latitud_consultorio: Number(a.toFixed(6)), longitud_consultorio: Number(b.toFixed(6)) }, error: null };
}
