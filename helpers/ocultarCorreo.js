// Oculta parte de la dirección antes de enviarla a la vista.
export const ocultarCorreo = (correo) => {
    if (typeof correo !== 'string') return '';
    const separador = correo.lastIndexOf('@');
    if (separador <= 0 || separador === correo.length - 1) return '****';
    const usuario = Array.from(correo.slice(0, separador));
    const dominio = correo.slice(separador + 1);
    // Mantiene al menos un carácter oculto incluso en usuarios cortos.
    const cantidad = Math.min(2, Math.floor((usuario.length - 1) / 2));
    const inicio = cantidad ? usuario.slice(0, cantidad).join('') : '';
    const final = cantidad ? usuario.slice(-cantidad).join('') : '';
    return `${inicio}****${final}@${dominio}`;
};
