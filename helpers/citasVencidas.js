import { Op } from 'sequelize';
import { Cita } from '../models/index.js';

export const obtenerFechaHoyBogotaISO = () => {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
};

export const cancelarCitasVencidasAutomaticamente = async ({ pacienteId = null, medicoId = null } = {}) => {
    const hoyISO = obtenerFechaHoyBogotaISO();

    const where = {
        fecha: { [Op.lt]: hoyISO },
        estado: { [Op.in]: ['pendiente', 'confirmada'] }
    };

    if (pacienteId) where.paciente_id = pacienteId;
    if (medicoId) where.medico_id = medicoId;

    const [actualizadas] = await Cita.update(
        {
            estado: 'cancelada',
            motivo_cambio: 'Cancelada automáticamente al pasar la fecha acordada.',
            token_decision_hash: null,
            token_decision_expira: null
        },
        { where }
    );

    return actualizadas;
};