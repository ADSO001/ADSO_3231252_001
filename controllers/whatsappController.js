import { Op } from 'sequelize';
import moment from 'moment-timezone';
import { Cita, Usuario } from '../models/index.js';
import {
    enviarTextoSimpleWhatsApp,
    enviarConfirmacionCancelacionWhatsApp,
    enviarOpcionesPostNoCancelarWhatsApp,
    enviarListaHorariosDisponiblesWhatsApp
} from '../helpers/whatsapp.js';

const obtenerProximosHorariosDisponibles = async (medicoId) => {
    const zonaHoraria = 'America/Bogota';
    const ahora = moment().tz(zonaHoraria);
    const horasBloques = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00'];
    const nombresDias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

    const fechaInicioStr = ahora.format('YYYY-MM-DD');
    const fechaFinStr = ahora.clone().add(10, 'days').format('YYYY-MM-DD');

    const citasOcupadas = await Cita.findAll({
        where: {
            medico_id: medicoId,
            estado: { [Op.in]: ['pendiente', 'confirmada'] },
            fecha: { [Op.between]: [fechaInicioStr, fechaFinStr] }
        },
        attributes: ['fecha', 'hora']
    });

    const slotsLibres = [];

    for (let d = 0; d <= 10 && slotsLibres.length < 10; d++) {
        const diaMoment = ahora.clone().add(d, 'days');
        const diaSemana = diaMoment.day();

        if (diaSemana === 0 || diaSemana === 6) continue;

        const fechaISO = diaMoment.format('YYYY-MM-DD');
        const fechaCorta = diaMoment.format('DD/MM');
        const diaNombre = nombresDias[diaSemana];

        for (const hora of horasBloques) {
            if (slotsLibres.length >= 10) break;

            const momentoSlot = moment.tz(`${fechaISO} ${hora}`, 'YYYY-MM-DD HH:mm', zonaHoraria);
            if (momentoSlot.isSameOrBefore(ahora.clone().add(1, 'hour'))) continue;

            const estaOcupado = citasOcupadas.some(
                c => c.fecha === fechaISO && String(c.hora).startsWith(hora)
            );

            if (!estaOcupado) {
                slotsLibres.push({
                    fecha: fechaISO,
                    hora,
                    fechaCorta,
                    diaNombre
                });
            }
        }
    }

    return slotsLibres;
};

export const verificarWebhookWhatsApp = (req, res) => {
    const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || 'sigcmi_webhook_secreto';
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === verifyToken) {
        console.log('✅ Webhook de WhatsApp verificado por Meta');
        return res.status(200).send(challenge);
    }
    return res.sendStatus(403);
};

export const recibirWebhookWhatsApp = async (req, res) => {
    res.sendStatus(200);

    try {
        const entry = req.body.entry?.[0];
        const changes = entry?.changes?.[0];
        const value = changes?.value;

        // Ignorar notificaciones de estado (enviado, entregado, leído)
        if (value?.statuses) return;

        const message = value?.messages?.[0];
        if (!message) return;

        console.log('📩 Mensaje entrante de WhatsApp:', JSON.stringify(message, null, 2));

        if (message.type !== 'interactive') {
            console.log('ℹ️ Mensaje ignorado porque no es botón ni lista (tipo:', message.type, ')');
            return;
        }

        const respuestaId =
            message.interactive?.button_reply?.id ||
            message.interactive?.list_reply?.id;

        if (!respuestaId) {
            console.log('⚠️ No se encontró ID en la respuesta interactiva');
            return;
        }

        const partes = respuestaId.split('_');
        const accion = partes[0];
        const citaId = partes[1];
        const telefonoRemitente = message.from;

        console.log(`🔎 Procesando acción: [${accion}] para cita ID: [${citaId}] desde [${telefonoRemitente}]`);

        const cita = await Cita.findByPk(citaId, {
            include: [
                { model: Usuario, as: 'paciente' },
                { model: Usuario, as: 'medico' }
            ]
        });

        if (!cita) {
            console.log('❌ Cita no encontrada en BD');
            await enviarTextoSimpleWhatsApp(telefonoRemitente, '⚠️ No encontramos información activa para esta cita.');
            return;
        }

        if (['cancelada', 'completada'].includes(cita.estado)) {
            console.log(`ℹ️ Cita en estado ${cita.estado}, avisando al usuario`);
            await enviarTextoSimpleWhatsApp(
                telefonoRemitente,
                `ℹ️ Esta cita ya se encuentra en estado *${cita.estado}*. Si necesitas agendar una nueva, ingresa a tu portal SIGCMI.`
            );
            return;
        }

        const horaActualFormateada = String(cita.hora).substring(0, 5);

        if (accion === 'CONFIRMAR') {
            cita.estado = 'confirmada';
            cita.canal_confirmacion = 'WhatsApp';
            cita.notas = cita.notas
                ? `${cita.notas} | Asistencia confirmada por el paciente vía WhatsApp.`
                : 'Asistencia confirmada por el paciente vía WhatsApp.';
            await cita.save();

            await enviarTextoSimpleWhatsApp(
                telefonoRemitente,
                `✅ *¡Asistencia Confirmada!*\n\nGracias por confirmar, *${cita.paciente.nombre}*. Tu cita ha quedado ratificada:\n\n📅 *Fecha:* ${cita.fecha}\n⏰ *Hora:* ${horaActualFormateada}\n👨‍⚕️ *Profesional:* Dr(a). ${cita.medico.nombre} ${cita.medico.apellido}\n\n¡Te esperamos! Recuerda llegar 15 minutos antes. 🤝`
            );
        } else if (accion === 'CANCELAR') {
            await enviarConfirmacionCancelacionWhatsApp({
                telefono: telefonoRemitente,
                cita,
                medico: cita.medico
            });
        } else if (accion === 'SICANCELAR') {
            cita.estado = 'cancelada';
            cita.canal_confirmacion = 'WhatsApp';
            await cita.save();

            await enviarTextoSimpleWhatsApp(
                telefonoRemitente,
                `❌ *Cita Cancelada*\n\nTu cita del *${cita.fecha}* a las *${horaActualFormateada}* con el Dr(a). ${cita.medico.nombre} ${cita.medico.apellido} ha sido cancelada exitosamente y el espacio fue liberado.\n\n¡Gracias por avisarnos! Cuando desees volver a agendar, estamos para servirte. 👋`
            );
        } else if (accion === 'NOCANCELAR') {
            await enviarOpcionesPostNoCancelarWhatsApp({
                telefono: telefonoRemitente,
                cita,
                medico: cita.medico
            });
        } else if (accion === 'REPROGRAMAR') {
            const slotsDisponibles = await obtenerProximosHorariosDisponibles(cita.medico_id);

            if (slotsDisponibles.length === 0) {
                const urlPanel = `${process.env.BACKEND_URL || 'http://localhost'}:${process.env.PORT || 3000}/patientPanel`;
                await enviarTextoSimpleWhatsApp(
                    telefonoRemitente,
                    `😔 Lo sentimos, el *Dr(a). ${cita.medico.nombre} ${cita.medico.apellido}* no tiene turnos libres en los próximos días.\n\nPuedes revisar fechas más adelante directamente en tu portal:\n${urlPanel}`
                );
                return;
            }

            await enviarListaHorariosDisponiblesWhatsApp({
                telefono: telefonoRemitente,
                cita,
                medico: cita.medico,
                slotsDisponibles
            });
        } else if (accion === 'NUEVOHORARIO') {
            const nuevaFecha = partes[2];
            const nuevaHora = partes[3];

            const choque = await Cita.findOne({
                where: {
                    medico_id: cita.medico_id,
                    fecha: nuevaFecha,
                    hora: { [Op.like]: `${nuevaHora}%` },
                    estado: { [Op.in]: ['pendiente', 'confirmada'] },
                    id: { [Op.ne]: cita.id }
                }
            });

            if (choque) {
                await enviarTextoSimpleWhatsApp(
                    telefonoRemitente,
                    `⚠️ Ese horario acaba de ser ocupado por otro paciente. Por favor, toca nuevamente el botón *Ver horarios* del mensaje anterior para elegir otro turno disponible.`
                );
                return;
            }

            cita.fecha = nuevaFecha;
            cita.hora = `${nuevaHora}:00`;
            cita.estado = 'confirmada';
            cita.canal_confirmacion = 'WhatsApp';
            cita.recordatorio_enviado = false;
            cita.notas = cita.notas
                ? `${cita.notas} | Reprogramada vía WhatsApp para el ${nuevaFecha} a las ${nuevaHora}.`
                : `Reprogramada vía WhatsApp para el ${nuevaFecha} a las ${nuevaHora}.`;
            await cita.save();

            await enviarTextoSimpleWhatsApp(
                telefonoRemitente,
                `✅ *¡Cita Reprogramada con Éxito!*\n\nHemos actualizado tu consulta con los siguientes datos:\n\n📅 *Nueva Fecha:* ${nuevaFecha}\n⏰ *Nueva Hora:* ${nuevaHora}\n👨‍⚕️ *Profesional:* Dr(a). ${cita.medico.nombre} ${cita.medico.apellido}\n\n¡Muchas gracias por gestionar tu cita con anticipación! Te enviaremos un recordatorio 24 horas antes. 🤝`
            );
        }
    } catch (error) {
        console.error('❌ Error procesando respuesta interactiva de WhatsApp:', error);
    }
};