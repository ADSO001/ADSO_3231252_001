const HORARIO_POR_DEFECTO = {
    0: { activo: true, inicio: '08:00', fin: '20:00' },
    1: { activo: true, inicio: '08:00', fin: '20:00' },
    2: { activo: true, inicio: '08:00', fin: '20:00' },
    3: { activo: true, inicio: '08:00', fin: '20:00' },
    4: { activo: true, inicio: '08:00', fin: '20:00' },
    5: { activo: false, inicio: '08:00', fin: '17:00' },
    6: { activo: false, inicio: '08:00', fin: '17:00' }
};

const normalizarHoraTexto = (hStr, ampm = '') => {
    const partes = hStr.split(':');
    let hora = Number(partes[0]);
    const min = partes[1] ? partes[1].padStart(2, '0') : '00';
    const sufijo = ampm.toUpperCase();
    if (sufijo === 'PM' && hora < 12) hora += 12;
    if (sufijo === 'AM' && hora === 12) hora = 0;
    return `${String(hora).padStart(2, '0')}:${min}`;
};

const parsearHorarioTextoLegado = (texto) => {
    if (!texto || typeof texto !== 'string') return null;

    const base = {
        0: { activo: false, inicio: '08:00', fin: '17:00' },
        1: { activo: false, inicio: '08:00', fin: '17:00' },
        2: { activo: false, inicio: '08:00', fin: '17:00' },
        3: { activo: false, inicio: '08:00', fin: '17:00' },
        4: { activo: false, inicio: '08:00', fin: '17:00' },
        5: { activo: false, inicio: '08:00', fin: '17:00' },
        6: { activo: false, inicio: '08:00', fin: '17:00' }
    };

    const diasClaves = [
        { idx: 0, regex: /\b(lunes|lun)\b/i },
        { idx: 1, regex: /\b(martes|mar)\b/i },
        { idx: 2, regex: /\b(mi[eé]rcoles|mi[eé])\b/i },
        { idx: 3, regex: /\b(jueves|jue)\b/i },
        { idx: 4, regex: /\b(viernes|vie)\b/i },
        { idx: 5, regex: /\b(s[aá]bado|s[aá]b)\b/i },
        { idx: 6, regex: /\b(domingo|dom)\b/i }
    ];

    const bloques = texto.replace(/([ap])\s*\.\s*m\s*\./gi, '$1m').split('|');
    let encontroAlgo = false;

    for (const bloque of bloques) {
        const horasMatch = bloque.match(/(\d{1,2}(?::\d{2})?)\s*(AM|PM)?\s*(?:-|a|hasta)\s*(\d{1,2}(?::\d{2})?)\s*(AM|PM)?/i);
        if (!horasMatch) continue;

        const inicio = normalizarHoraTexto(horasMatch[1], horasMatch[2] || '');
        const fin = normalizarHoraTexto(horasMatch[3], horasMatch[4] || '');
        const rangoMatch = bloque.match(/\b(lunes|lun|martes|mar|mi[eé]rcoles|mi[eé]|jueves|jue|viernes|vie|s[aá]bado|s[aá]b|domingo|dom)\b\s*(?:a|-|hasta)\s*\b(lunes|lun|martes|mar|mi[eé]rcoles|mi[eé]|jueves|jue|viernes|vie|s[aá]bado|s[aá]b|domingo|dom)\b/i);

        if (rangoMatch) {
            const idxInicio = diasClaves.findIndex(d => d.regex.test(rangoMatch[1]));
            const idxFin = diasClaves.findIndex(d => d.regex.test(rangoMatch[2]));
            if (idxInicio !== -1 && idxFin !== -1 && idxInicio <= idxFin) {
                for (let i = idxInicio; i <= idxFin; i++) {
                    base[i] = { activo: true, inicio, fin };
                    encontroAlgo = true;
                }
                continue;
            }
        }

        for (const d of diasClaves) {
            if (d.regex.test(bloque)) {
                base[d.idx] = { activo: true, inicio, fin };
                encontroAlgo = true;
            }
        }
    }

    return encontroAlgo ? base : null;
};

export const obtenerHorarioMedico = (medico) => {
    if (!medico) return HORARIO_POR_DEFECTO;
    if (medico.horarios_detalle) {
        try {
            const parsed = typeof medico.horarios_detalle === 'string'
                ? JSON.parse(medico.horarios_detalle)
                : medico.horarios_detalle;
            if (parsed && typeof parsed === 'object' && Object.keys(parsed).length) return parsed;
        } catch {
            // Continúa al respaldo en texto
        }
    }
    return parsearHorarioTextoLegado(medico.horarios) || (medico.horarios ? {} : HORARIO_POR_DEFECTO);
};

export const obtenerFranjasDia = (dia) => {
    if (!dia?.activo) return [];
    const franjas = Array.isArray(dia.franjas) && dia.franjas.length
        ? dia.franjas : [{ inicio: dia.inicio, fin: dia.fin }];
    return franjas.filter(f => f && /^([01]\d|2[0-3]):[0-5]\d$/.test(f.inicio) && /^(?:([01]\d|2[0-3]):[0-5]\d|24:00)$/.test(f.fin) && f.inicio < f.fin);
};

export const fechaBogotaISO = (ms = Date.now()) => {
    const partes = new Intl.DateTimeFormat('en', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms));
    const valor = tipo => partes.find(p => p.type === tipo).value;
    return `${valor('year')}-${valor('month')}-${valor('day')}`;
};

const sumarDias = (iso, dias) => {
    const d = new Date(`${iso}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + dias);
    return d.toISOString().slice(0, 10);
};
const lunesDe = iso => sumarDias(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));
const fechaValida = iso => typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(Date.parse(`${iso}T12:00:00Z`)) && new Date(`${iso}T12:00:00Z`).toISOString().slice(0,10) === iso;
const nombresDias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export function construirSemanaAgenda({ fecha, ahoraMs = Date.now(), horario = {}, citaReprogramar = null } = {}) {
    const hoy = fechaBogotaISO(ahoraMs);
    const lunesActual = lunesDe(hoy);
    const franjas = Array.from({length: 7}, (_, i) => obtenerFranjasDia(horario[i]));
    // Conserva bloques por hora, incluyendo inicios a media hora de cada franja.
    const horas = [...new Set(franjas.flatMap(fs => fs.flatMap(f => {
        const a = Number(f.inicio.slice(0,2))*60 + Number(f.inicio.slice(3));
        const b = Number(f.fin.slice(0,2))*60 + Number(f.fin.slice(3));
        const hs = [];
        for (let m = a; m < b; m += 60) hs.push(`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`);
        return hs;
    })))].sort();
    const solicitada = fechaValida(fecha) ? fecha : fechaValida(citaReprogramar?.fecha) ? citaReprogramar.fecha : null;
    let lunes = solicitada && solicitada >= hoy ? lunesDe(solicitada) : solicitada && lunesDe(solicitada) >= lunesActual ? lunesDe(solicitada) : lunesActual;
    if (!solicitada && horas.length && !franjas.some((fs,i) => horas.some(h => fs.some(f => h >= f.inicio && h < f.fin) && new Date(`${sumarDias(lunes,i)}T${h}:00-05:00`).getTime() - ahoraMs >= 12*60*60*1000))) {
        lunes = sumarDias(lunes,7);
    }
    const diasSemana = nombresDias.map((nombre,i) => {
        const fechaISO = sumarDias(lunes,i);
        return { nombre, fechaISO, texto: `${fechaISO.slice(8,10)}/${fechaISO.slice(5,7)}` };
    });
    return { diasSemana, fechaAnterior: sumarDias(lunes,-7), fechaSiguiente: sumarDias(lunes,7), puedeRetrocederSemana: lunes > lunesActual, horasGrilla: horas };
}
