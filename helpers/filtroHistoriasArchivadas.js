import { createHash } from 'node:crypto';

export function filtrarHistoriasArchivadas(historias, seleccion = '') {
    const clave = h => {
        const m = h.medico_archivado;
        if (h.medico_id != null || !m || typeof m !== 'object' || !Object.keys(m).length) return '';
        const identidad = m.numero_documento
            ? ['documento', m.tipo_documento || '', String(m.numero_documento)]
            : ['nombre', m.nombre || '', m.apellido || '', m.especialidad || ''];
        return createHash('sha256').update(JSON.stringify(identidad)).digest('hex');
    };
    const mapa = new Map();
    for (const h of historias) {
        const id = clave(h);
        if (!id) continue;
        const m = h.medico_archivado;
        if (!mapa.has(id)) mapa.set(id, { id, nombre: [m.nombre, m.apellido].filter(Boolean).join(' ') || 'Médico sin nombre registrado', especialidad: m.especialidad || '', total: 0 });
        mapa.get(id).total++;
    }
    const medicos = [...mapa.values()].sort((a,b) => a.nombre.localeCompare(b.nombre,'es'));
    const medicoSeleccionado = typeof seleccion === 'string' && (seleccion === 'todos-eliminados' || mapa.has(seleccion)) ? seleccion : '';
    return { medicos, medicoSeleccionado, totalArchivadas: historias.length, historias: medicoSeleccionado ? historias.filter(h => medicoSeleccionado === 'todos-eliminados' ? Boolean(clave(h)) : clave(h) === medicoSeleccionado) : historias };
}
