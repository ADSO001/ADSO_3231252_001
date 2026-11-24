import { Op } from 'sequelize';
import moment from 'moment-timezone';
import { Cita, Usuario } from '../models/index.js';
import { enviarRecordatorioCitaWhatsApp } from './whatsapp.js';

export const iniciarRecordatoriosAutomaticos = () => {
    const zonaHoraria = 'America/Bogota';

    const revisarYEnviar = async () => {
        try {
            const ahora = moment().tz(zonaHoraria);
            const hoyStr = ahora.format('YYYY-MM-DD');
            const pasadoMananaStr = ahora.clone().add(2, 'days').format('YYYY-MM-DD');

            // Buscamos citas ya aprobadas por el médico ('confirmada') que aún no tengan recordatorio
            const citasCandidatas = await Cita.findAll({
                where: {
                    estado: 'confirmada',
                    recordatorio_enviado: false,
                    fecha: {
                        [Op.between]: [hoyStr, pasadoMananaStr]
                    }
                },
                include: [
                    { model: Usuario, as: 'paciente' },
                    { model: Usuario, as: 'medico' }
                ]
            });

            for (const cita of citasCandidatas) {
                const fechaHoraCita = moment.tz(`${cita.fecha} ${cita.hora}`, 'YYYY-MM-DD HH:mm:ss', zonaHoraria);
                const horasFaltantes = fechaHoraCita.diff(ahora, 'hours', true);

                // Si faltan 24 horas o menos (y la cita aún no ha pasado)
                if (horasFaltantes > 0 && horasFaltantes <= 24) {
                    const enviado = await enviarRecordatorioCitaWhatsApp({
                        paciente: cita.paciente,
                        medico: cita.medico,
                        cita
                    });

                    if (enviado) {
                        cita.recordatorio_enviado = true;
                        await cita.save();
                        console.log(`✅ Recordatorio de WhatsApp enviado para cita ID: ${cita.id}`);
                    }
                }
            }
        } catch (error) {
            console.error('❌ Error en tarea automática de recordatorios WhatsApp:', error);
        }
    };

    // Ejecutar inmediatamente al arrancar el servidor y luego cada 15 minutos
    revisarYEnviar();
    setInterval(revisarYEnviar, 15 * 60 * 1000);
};