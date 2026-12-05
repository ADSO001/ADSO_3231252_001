import { cuentaActiva } from "../helpers/estadoCuenta.js";
import { Cita, Usuario } from '../models/index.js';
import { randomBytes, createHash } from 'node:crypto';
import { Op } from 'sequelize';
import { emailNuevaSolicitudCita, emailEstadoCitaPaciente } from '../helpers/emails.js';
import {
    enviarNotificacionCitaWhatsApp,
    enviarAlertaNuevaCitaMedicoWhatsApp
} from '../helpers/whatsapp.js';

const solicitudesEnProceso = new Set();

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

    const bloques = texto.split('|');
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

const obtenerHorarioMedico = (medico) => {
    if (!medico) return HORARIO_POR_DEFECTO;
    if (medico.horarios_detalle) {
        try {
            const parsed = typeof medico.horarios_detalle === 'string'
                ? JSON.parse(medico.horarios_detalle)
                : medico.horarios_detalle;
            if (parsed && typeof parsed === 'object') return parsed;
        } catch {
            // Continúa al respaldo en texto
        }
    }
    return parsearHorarioTextoLegado(medico.horarios) || HORARIO_POR_DEFECTO;
};

const validarDisponibilidadMedico = async ({
    medico,
    fecha,
    hora,
    excluirCitaId = null,
    minAnticipacionHoras = 12
}) => {
    if (!cuentaActiva(medico)) {
        return { valido: false, codigo: 'no_disponible', error: 'Médico no encontrado.' };
    }

    if (!fecha || !hora || !/^\d{4}-\d{2}-\d{2}$/.test(String(fecha))) {
        return { valido: false, codigo: 'fecha_invalida', error: 'La fecha seleccionada no es válida.' };
    }

    const horaStr = String(hora).trim();
    if (!/^\d{2}:\d{2}(:\d{2})?$/.test(horaStr)) {
        return { valido: false, codigo: 'hora_invalida', error: 'La hora seleccionada no es válida.' };
    }

    const horaHHMM = horaStr.slice(0, 5);
    const citaDate = new Date(`${fecha}T${horaHHMM}:00-05:00`);
    if (Number.isNaN(citaDate.getTime())) {
        return { valido: false, codigo: 'fecha_invalida', error: 'La fecha u hora seleccionada no es válida.' };
    }

    const ahoraMs = Date.now();
    const citaMs = citaDate.getTime();

    if (citaMs <= ahoraMs) {
        return {
            valido: false,
            codigo: 'pasado',
            error: 'No puedes agendar ni reprogramar una cita en un día u hora anterior a la actual.'
        };
    }

    if (minAnticipacionHoras > 0 && (citaMs - ahoraMs) < minAnticipacionHoras * 60 * 60 * 1000) {
        return {
            valido: false,
            codigo: 'anticipacion',
            error: `Debes agendar tu cita con al menos ${minAnticipacionHoras} horas de anticipación.`
        };
    }

    const fechaObj = new Date(`${fecha}T12:00:00`);
    const jsDay = fechaObj.getDay();
    const diaIdx = jsDay === 0 ? 6 : jsDay - 1;
    const horario = obtenerHorarioMedico(medico);
    const cfgDia = horario[diaIdx] || horario[String(diaIdx)];

    const franjasDia = cfgDia && cfgDia.activo
        ? (Array.isArray(cfgDia.franjas) && cfgDia.franjas.length > 0
            ? cfgDia.franjas
            : [{ inicio: cfgDia.inicio, fin: cfgDia.fin }])
        : [];

    const dentroDeFranja = franjasDia.some(
        (f) => f && f.inicio && f.fin && horaHHMM >= f.inicio && horaHHMM < f.fin
    );

    if (!dentroDeFranja) {
        return {
            valido: false,
            codigo: 'fuera_horario',
            error: 'El médico no atiende en el día u horario seleccionado.'
        };
    }

    const prefijoHora = horaHHMM.slice(0, 2);
    const whereChoque = {
        medico_id: medico.id,
        fecha,
        hora: { [Op.between]: [`${prefijoHora}:00:00`, `${prefijoHora}:59:59`] },
        estado: { [Op.in]: ['pendiente', 'confirmada'] }
    };

    if (excluirCitaId) {
        whereChoque.id = { [Op.ne]: excluirCitaId };
    }

    const citaExistente = await Cita.findOne({ where: whereChoque });
    if (citaExistente) {
        return {
            valido: false,
            codigo: 'ocupado',
            error: 'Ese horario ya se encuentra ocupado.'
        };
    }

    return { valido: true };
};

const crearCita = async (req, res) => {
    const { medico_id, fecha, hora, motivo } = req.body;
    const paciente_id = req.usuario?.id;

    if (!medico_id || !paciente_id || !fecha || !hora || !motivo || !String(motivo).trim()) {
        return res.redirect(`/paciente/agendar?medicoId=${encodeURIComponent(medico_id || '')}&error=datos_incompletos`);
    }

    const horaNormalizada = String(hora).substring(0, 5);
    const llaveMedico = `medico_${medico_id}_${fecha}_${horaNormalizada}`;
    const llavePaciente = `paciente_${paciente_id}_${fecha}_${horaNormalizada}`;

    if (solicitudesEnProceso.has(llaveMedico) || solicitudesEnProceso.has(llavePaciente)) {
        return res.redirect('/patientPanel');
    }

    solicitudesEnProceso.add(llaveMedico);
    solicitudesEnProceso.add(llavePaciente);

    try {
        const [medico, paciente] = await Promise.all([
            Usuario.findOne({ where: { id: medico_id, rol: 'medico', estado_aprobacion: 'aprobado', estado_cuenta: 'activa' } }),
            Usuario.findByPk(paciente_id)
        ]);

        if (!cuentaActiva(medico) || !cuentaActiva(paciente)) {
            return res.redirect(`/paciente/agendar?medicoId=${encodeURIComponent(medico_id || '')}&error=datos_incompletos`);
        }

        const disponibilidad = await validarDisponibilidadMedico({
            medico,
            fecha,
            hora,
            minAnticipacionHoras: 12
        });

        if (!disponibilidad.valido) {
            return res.redirect(`/paciente/agendar?medicoId=${medico.id}&fecha=${encodeURIComponent(fecha)}&error=${encodeURIComponent(disponibilidad.codigo)}`);
        }

        const token = randomBytes(32).toString('hex');
        const tokenHash = createHash('sha256').update(token).digest('hex');

        const cita = await Cita.create({
            paciente_id,
            medico_id: medico.id,
            fecha,
            hora,
            motivo: String(motivo).trim(),
            especialidad: String(medico.especialidad || 'General').slice(0, 100),
            estado: 'pendiente',
            token_decision_hash: tokenHash,
            token_decision_expira: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        });

        try {
            await emailNuevaSolicitudCita({ medico, paciente, cita, token });
        } catch (emailError) {
            console.error('No se pudo enviar el correo de nueva solicitud:', emailError.message);
        }

        try {
            await Promise.all([
                enviarNotificacionCitaWhatsApp({ paciente, medico, cita, tipo: 'agendada' }),
                enviarAlertaNuevaCitaMedicoWhatsApp({ medico, paciente, cita })
            ]);
        } catch (waError) {
            console.error('No se pudo enviar WhatsApp de nueva solicitud:', waError.message);
        }

        return res.redirect('/patientPanel');
    } catch (error) {
        console.error('Error detallado al crear la cita:', error);
        const medicoId = req.body?.medico_id ? encodeURIComponent(req.body.medico_id) : '';
        return res.redirect(`/paciente/agendar?medicoId=${medicoId}&error=error_servidor`);
    } finally {
        solicitudesEnProceso.delete(llaveMedico);
        solicitudesEnProceso.delete(llavePaciente);
    }
};

const obtenerDecisionCorreo = async (req, res) => {
    const { token, decision } = req.params;
    if (!['confirmada', 'cancelada'].includes(decision)) {
        return res.status(400).render('appointmentDecision', { error: 'La opción seleccionada no es válida.' });
    }

    try {
        const tokenHash = createHash('sha256').update(token).digest('hex');
        const cita = await Cita.findOne({
            where: {
                token_decision_hash: tokenHash,
                token_decision_expira: { [Op.gt]: new Date() },
                estado: 'pendiente'
            },
            include: [
                { model: Usuario, as: 'medico', attributes: ['nombre', 'apellido', 'especialidad', 'tarjeta_profesional', 'estado_cuenta'] },
                { model: Usuario, as: 'paciente', attributes: ['nombre', 'apellido', 'tipo_documento', 'numero_documento', 'fecha_nacimiento', 'telefono', 'telefono_emergencia', 'email', 'estado_cuenta'] }
            ]
        });

        if (!cita || !cuentaActiva(cita.medico) || !cuentaActiva(cita.paciente)) {
            return res.status(410).render('appointmentDecision', { error: 'Este enlace ya fue utilizado, venció o la solicitud ya fue atendida.' });
        }

        return res.render('appointmentDecision', {
            cita,
            token,
            decision,
            csrfToken: typeof req.csrfToken === 'function' ? req.csrfToken() : ''
        });
    } catch (error) {
        console.error('Error al abrir decisión por correo:', error);
        return res.status(500).render('appointmentDecision', { error: 'No fue posible consultar la solicitud. Inténtalo nuevamente.' });
    }
};

const decidirCitaDesdeCorreo = async (req, res) => {
    const { token, decision } = req.params;
    if (!['confirmada', 'cancelada'].includes(decision)) {
        return res.status(400).render('appointmentDecision', { error: 'La opción seleccionada no es válida.' });
    }

    try {
        const tokenHash = createHash('sha256').update(token).digest('hex');
        const cita = await Cita.findOne({
            where: {
                token_decision_hash: tokenHash,
                token_decision_expira: { [Op.gt]: new Date() },
                estado: 'pendiente'
            },
            include: [{ model: Usuario, as: 'medico' }, { model: Usuario, as: 'paciente' }]
        });

        if (!cita || !cuentaActiva(cita.medico) || !cuentaActiva(cita.paciente)) {
            return res.status(410).render('appointmentDecision', { error: 'Esta solicitud ya fue atendida o el enlace venció.' });
        }

        const [actualizadas] = await Cita.update({
            estado: decision,
            token_decision_hash: null,
            token_decision_expira: null
        }, {
            where: { id: cita.id, estado: 'pendiente', token_decision_hash: tokenHash, token_decision_expira: { [Op.gt]: new Date() } }
        });

        if (!actualizadas) {
            return res.status(409).render('appointmentDecision', { error: 'Otro usuario ya respondió esta solicitud. No se realizaron cambios adicionales.' });
        }

        try {
            await emailEstadoCitaPaciente({ paciente: cita.paciente, medico: cita.medico, cita, estado: decision });
        } catch (emailError) {
            console.error('No se pudo enviar el correo de respuesta al paciente:', emailError.message);
        }

        try {
            await enviarNotificacionCitaWhatsApp({
                paciente: cita.paciente,
                medico: cita.medico,
                cita,
                tipo: decision === 'confirmada' ? 'confirmada' : 'rechazada'
            });
        } catch (waError) {
            console.error('No se pudo enviar WhatsApp de respuesta al paciente:', waError.message);
        }

        return res.render('appointmentDecision', {
            resultado: decision === 'confirmada' ? 'La cita fue confirmada correctamente.' : 'La solicitud fue rechazada y la cita quedó cancelada.'
        });
    } catch (error) {
        console.error('Error al responder solicitud desde correo:', error);
        return res.status(500).render('appointmentDecision', { error: 'Ocurrió un error al procesar la decisión.' });
    }
};

const decidirCitaDesdePanel = async (req, res) => {
    const { id } = req.params;
    const { decision } = req.body;
    const medicoId = req.usuario.id;

    const responderJson = req.accepts(['json', 'html']) === 'json';
    if (req.usuario.rol !== 'medico' || !['confirmada', 'cancelada'].includes(decision)) {
        return responderJson ? res.status(403).json({ error: 'No tienes permiso para realizar esta acción.' }) : res.status(403).redirect('/medicalPanel');
    }

    try {
        const cita = await Cita.findOne({
            where: { id, medico_id: medicoId, estado: 'pendiente' },
            include: [{ model: Usuario, as: 'medico' }, { model: Usuario, as: 'paciente' }]
        });

        if (!cita) return responderJson ? res.status(404).json({ error: 'La solicitud ya no está pendiente o no existe.' }) : res.redirect('/medicalPanel');

        const [actualizadas] = await Cita.update({
            estado: decision,
            token_decision_hash: null,
            token_decision_expira: null
        }, { where: { id, medico_id: medicoId, estado: 'pendiente' } });

        if (!actualizadas) return responderJson ? res.status(409).json({ error: 'La solicitud ya fue atendida.' }) : res.redirect('/medicalPanel');

        try {
            await emailEstadoCitaPaciente({ paciente: cita.paciente, medico: cita.medico, cita, estado: decision });
        } catch (emailError) {
            console.error('No se pudo enviar el correo de respuesta al paciente:', emailError.message);
        }

        try {
            await enviarNotificacionCitaWhatsApp({
                paciente: cita.paciente,
                medico: cita.medico,
                cita,
                tipo: decision === 'confirmada' ? 'confirmada' : 'rechazada'
            });
        } catch (waError) {
            console.error('No se pudo enviar WhatsApp de respuesta al paciente:', waError.message);
        }

        return responderJson ? res.json({ mensaje: decision === 'confirmada' ? 'Cita confirmada correctamente.' : 'Solicitud rechazada correctamente.' }) : res.redirect('/medicalPanel');
    } catch (error) {
        console.error('Error al decidir cita desde el panel:', error);
        return responderJson ? res.status(500).json({ error: 'Ocurrió un error al actualizar la cita.' }) : res.redirect('/medicalPanel');
    }
};

const cancelarCita = async (req, res) => {
    const { id } = req.params;
    const usuarioId = req.usuario.id;
    const rol = req.usuario.rol;

    try {
        const cita = await Cita.findByPk(id, {
            include: [
                { model: Usuario, as: 'paciente' },
                { model: Usuario, as: 'medico' }
            ]
        });
        
        if (!cita) {
            return res.status(404).json({ error: 'Cita no encontrada' });
        }

        if (rol === 'paciente' && cita.paciente_id !== usuarioId) return res.status(403).json({ error: 'No autorizado' });
        if (rol === 'medico' && cita.medico_id !== usuarioId) return res.status(403).json({ error: 'No autorizado' });

        cita.estado = 'cancelada';
        await cita.save();

        try {
            await enviarNotificacionCitaWhatsApp({ paciente: cita.paciente, medico: cita.medico, cita, tipo: 'cancelada' });
        } catch (waError) {
            console.error('No se pudo enviar WhatsApp de cancelación:', waError.message);
        }

        return res.json({ mensaje: 'Cita cancelada correctamente' });
    } catch (error) {
        console.error("Error al cancelar:", error);
        return res.status(500).json({ error: 'Error al cancelar la cita' });
    }
};

const reprogramarCita = async (req, res) => {
    const { id } = req.params;
    const { nuevaFecha, nuevaHora } = req.body;
    const usuarioId = req.usuario.id;
    const rol = req.usuario.rol;

    try {
        const cita = await Cita.findByPk(id, {
            include: [
                { model: Usuario, as: 'paciente' },
                { model: Usuario, as: 'medico' }
            ]
        });
        
        if (!cita) {
            return res.status(404).json({ error: 'Cita no encontrada' });
        }

        if (rol === 'paciente' && cita.paciente_id !== usuarioId) return res.status(403).json({ error: 'No autorizado' });
        if (rol === 'medico' && cita.medico_id !== usuarioId) return res.status(403).json({ error: 'No autorizado' });

        const disponibilidad = await validarDisponibilidadMedico({
            medico: cita.medico,
            fecha: nuevaFecha,
            hora: nuevaHora,
            excluirCitaId: cita.id,
            minAnticipacionHoras: rol === 'medico' ? 0 : 12
        });

        if (!disponibilidad.valido) {
            return res.status(400).json({ error: disponibilidad.error });
        }

        cita.fecha = nuevaFecha;
        cita.hora = nuevaHora;
        cita.recordatorio_enviado = false;
        await cita.save();

        try {
            await enviarNotificacionCitaWhatsApp({ paciente: cita.paciente, medico: cita.medico, cita, tipo: 'reprogramada' });
        } catch (waError) {
            console.error('No se pudo enviar WhatsApp de reprogramación:', waError.message);
        }

        return res.json({ mensaje: 'Cita reprogramada con éxito' });
    } catch (error) {
        console.error("Error al reprogramar:", error);
        return res.status(500).json({ error: 'Error al reprogramar la cita' });
    }
};

export {
    crearCita,
    cancelarCita,
    reprogramarCita,
    obtenerDecisionCorreo,
    decidirCitaDesdeCorreo,
    decidirCitaDesdePanel
};