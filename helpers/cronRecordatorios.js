import { Op } from 'sequelize';
import { Cita, Usuario } from '../models/index.js';
import { cuentaActiva } from './estadoCuenta.js';
import { enviarRecordatorioCitaWhatsApp } from './whatsapp.js';

let ejecutando = false;

const procesarRecordatorios24Horas = async () => {
    if (ejecutando) return;
    ejecutando = true;

    try {
        const ahoraMs = Date.now();
        const en24HorasMs = ahoraMs + 24 * 60 * 60 * 1000;

        const hoyBogota = new Date(ahoraMs).toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
        const mananaBogota = new Date(en24HorasMs + 6 * 60 * 60 * 1000).toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });

        const citasCandidatas = await Cita.findAll({
            where: {
                estado: 'confirmada',
                recordatorio_enviado: false,
                fecha: { [Op.between]: [hoyBogota, mananaBogota] }
            },
            include: [
                {
                    model: Usuario,
                    as: 'paciente',
                    attributes: ['id', 'nombre', 'apellido', 'telefono', 'estado_cuenta']
                },
                {
                    model: Usuario,
                    as: 'medico',
                    attributes: ['id', 'nombre', 'apellido', 'especialidad', 'estado_cuenta', 'estado_aprobacion']
                }
            ]
        });

        for (const cita of citasCandidatas) {
            const horaHHMM = String(cita.hora).slice(0, 5);
            const citaDate = new Date(`${cita.fecha}T${horaHHMM}:00-05:00`);
            const citaMs = citaDate.getTime();

            if (Number.isNaN(citaMs)) continue;

            const diferenciaMs = citaMs - ahoraMs;
            if (diferenciaMs <= 0 || diferenciaMs > 24 * 60 * 60 * 1000) continue;

            if (!cuentaActiva(cita.paciente) || !cuentaActiva(cita.medico)) {
                cita.recordatorio_enviado = true;
                await cita.save();
                continue;
            }

            const enviado = await enviarRecordatorioCitaWhatsApp({
                paciente: cita.paciente,
                medico: cita.medico,
                cita
            });

            if (enviado) {
                cita.recordatorio_enviado = true;
                await cita.save();
                console.log(`📲 Recordatorio WhatsApp enviado para cita ${cita.id}`);
            }
        }
    } catch (error) {
        console.error('❌ Error en el proceso automático de recordatorios WhatsApp:', error.message);
    } finally {
        ejecutando = false;
    }
};

export const iniciarCronRecordatorios = () => {
    setTimeout(() => {
        procesarRecordatorios24Horas();
    }, 5000);

    setInterval(procesarRecordatorios24Horas, 60 * 1000);
};