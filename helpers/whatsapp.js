import https from 'node:https';
import dns from 'node:dns/promises';

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const resolverPublico = new dns.Resolver();
resolverPublico.setServers(['1.1.1.1', '8.8.8.8']);

const obtenerIPsWhatsApp = async (hostname) => {
    const ips = new Set();

    try {
        const locales = await dns.lookup(hostname, { family: 4, all: true });
        for (const item of locales) {
            if (item?.address) ips.add(item.address);
        }
    } catch (_) {}

    try {
        const publicas = await resolverPublico.resolve4(hostname);
        for (const ip of publicas) {
            if (ip) ips.add(ip);
        }
    } catch (_) {}

    return [...ips];
};

const fetchIPv4Directo = (url, ipDestino, options = {}) => {
    return new Promise((resolve, reject) => {
        const urlObj = new URL(url);
        const bodyBuffer = options.body ? Buffer.from(options.body, 'utf8') : null;

        const headers = {
            'Host': urlObj.hostname,
            'User-Agent': 'SIGCMI-Backend/1.0',
            'Connection': 'close',
            ...(options.headers || {})
        };

        if (bodyBuffer) {
            headers['Content-Length'] = bodyBuffer.length;
        }

        const req = https.request(
            {
                host: ipDestino,
                port: 443,
                servername: urlObj.hostname,
                path: urlObj.pathname + urlObj.search,
                method: options.method || 'POST',
                headers,
                timeout: 15000
            },
            (res) => {
                let data = '';
                res.on('data', (chunk) => (data += chunk));
                res.on('end', () => {
                    resolve({
                        ok: res.statusCode >= 200 && res.statusCode < 300,
                        status: res.statusCode,
                        json: async () => JSON.parse(data || '{}'),
                        text: async () => data
                    });
                });
            }
        );

        req.on('timeout', () => {
            const err = new Error('Timeout conectando por IPv4 a graph.facebook.com');
            err.code = 'ETIMEDOUT';
            req.destroy(err);
        });
        req.on('error', reject);

        if (bodyBuffer) req.write(bodyBuffer);
        req.end();
    });
};

const formatearTelefonoCO = (telefono) => {
    if (!telefono) return null;
    let limpio = String(telefono).replace(/\D/g, '');
    if (limpio.length === 10 && limpio.startsWith('3')) {
        limpio = `57${limpio}`;
    }
    return limpio.length >= 10 ? limpio : null;
};

const formatearFechaNatural = (fecha) => {
    if (!fecha) return '';
    const fechaStr = fecha instanceof Date
        ? fecha.toISOString().slice(0, 10)
        : String(fecha).slice(0, 10);

    const fechaObj = new Date(`${fechaStr}T12:00:00-05:00`);
    if (Number.isNaN(fechaObj.getTime())) return fechaStr;

    return new Intl.DateTimeFormat('es-CO', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'America/Bogota'
    }).format(fechaObj);
};

const formatearHoraNatural = (hora) => {
    if (!hora) return '';
    const [hStr = '00', mStr = '00'] = String(hora).trim().split(':');
    const horas24 = Number(hStr);
    const minutos = mStr.padStart(2, '0');
    if (Number.isNaN(horas24)) return String(hora).slice(0, 5);

    const periodo = horas24 >= 12 ? 'p. m.' : 'a. m.';
    const horas12 = horas24 % 12 === 0 ? 12 : horas24 % 12;
    return `${horas12}:${minutos} ${periodo}`;
};

const enviarTextoWhatsApp = async (telefono, mensaje) => {
    const token = process.env.WHATSAPP_TOKEN;
    const phoneId = process.env.WHATSAPP_PHONE_ID;
    const version = process.env.WHATSAPP_VERSION || 'v21.0';

    if (!token || !phoneId) {
        console.warn('⚠️ Credenciales de WhatsApp no configuradas en el .env');
        return false;
    }

    const numeroDestino = formatearTelefonoCO(telefono);
    if (!numeroDestino) {
        console.warn(`⚠️ WhatsApp omitido: teléfono inválido o vacío ("${telefono}")`);
        return false;
    }

    const url = `https://graph.facebook.com/${version}/${phoneId}/messages`;
    const ips = await obtenerIPsWhatsApp('graph.facebook.com');

    if (ips.length === 0) {
        console.error('❌ Sin conexión a internet o DNS bloqueado: no se pudo resolver graph.facebook.com');
        return false;
    }

    const payload = JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: numeroDestino,
        type: 'text',
        text: { body: mensaje }
    });

    const maxIntentos = 3;

    for (let intento = 1; intento <= maxIntentos; intento++) {
        const ipActual = ips[(intento - 1) % ips.length];
        try {
            const response = await fetchIPv4Directo(url, ipActual, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json; charset=utf-8'
                },
                body: payload
            });

            const data = await response.json();
            if (!response.ok) {
                console.error('❌ Error API Meta WhatsApp:', JSON.stringify(data, null, 2));
                return false;
            }

            console.log(`✅ WhatsApp enviado a ${numeroDestino} (ID: ${data.messages?.[0]?.id || 'ok'})`);
            return true;
        } catch (error) {
            const esErrorTransitorio = ['ECONNRESET', 'ETIMEDOUT', 'EPIPE'].includes(error.code);
            console.error(`❌ Error de red enviando WhatsApp (${ipActual}, intento ${intento}/${maxIntentos}):`, error.code || error.message);

            if (esErrorTransitorio && intento < maxIntentos) {
                await esperar(1500 * intento);
                continue;
            }
            return false;
        }
    }

    return false;
};

// 1. Recordatorio automático 24 horas antes de una cita confirmada
export const enviarRecordatorioCitaWhatsApp = async ({ paciente, medico, cita }) => {
    if (!paciente?.telefono || !medico) return false;

    const fechaTexto = formatearFechaNatural(cita.fecha);
    const horaTexto = formatearHoraNatural(cita.hora);
    const especialidad = cita.especialidad || medico.especialidad || 'General';
    const motivoTexto = cita.motivo ? String(cita.motivo).trim() : 'Consulta médica';

    const mensaje = [
        `🏥 *Recordatorio de Cita Médica - SIGCMI*`,
        ``,
        `Hola *${paciente.nombre} ${paciente.apellido}*, te recordamos tu cita médica confirmada:`,
        ``,
        `📅 *Día:* ${fechaTexto}`,
        `⏰ *Hora:* ${horaTexto}`,
        `👨‍⚕️ *Profesional:* Dr(a). ${medico.nombre} ${medico.apellido}`,
        `🩺 *Especialidad:* ${especialidad}`,
        `📝 *Motivo:* ${motivoTexto}`,
        ``,
        `Por favor preséntate *15 minutos antes* de tu consulta.`,
        `_Canal automático de notificaciones SIGCMI. No responder a este chat._`
    ].join('\n');

    return await enviarTextoWhatsApp(paciente.telefono, mensaje);
};

// 2. Notificaciones al paciente según el estado de su cita
export const enviarNotificacionCitaWhatsApp = async ({ paciente, medico, cita, tipo }) => {
    if (!paciente?.telefono || !medico) return false;

    const fechaTexto = formatearFechaNatural(cita.fecha);
    const horaTexto = formatearHoraNatural(cita.hora);
    const especialidad = cita.especialidad || medico.especialidad || 'General';
    const motivoTexto = cita.motivo ? String(cita.motivo).trim() : 'Consulta médica';

    const encabezados = {
        agendada: '⏳ *Solicitud de Cita en Espera de Confirmación - SIGCMI*',
        confirmada: '✅ *Cita Médica Aprobada - SIGCMI*',
        rechazada: '🚫 *Solicitud de Cita Rechazada - SIGCMI*',
        reprogramada: '🔄 *Cita Médica Reprogramada - SIGCMI*',
        cancelada: '❌ *Cita Médica Cancelada - SIGCMI*'
    };

    const descripciones = {
        agendada: `Hola *${paciente.nombre} ${paciente.apellido}*, hemos registrado tu solicitud de cita y se encuentra *a la espera de confirmación* por parte del profesional:`,
        confirmada: `Hola *${paciente.nombre} ${paciente.apellido}*, tu cita médica ha sido *aprobada* con los siguientes detalles:`,
        rechazada: `Hola *${paciente.nombre} ${paciente.apellido}*, te informamos que el profesional no pudo aprobar tu solicitud de cita. Puedes agendar otro horario desde tu portal SIGCMI:`,
        reprogramada: `Hola *${paciente.nombre} ${paciente.apellido}*, tu cita médica ha sido *reprogramada* para una nueva fecha y hora:`,
        cancelada: `Hola *${paciente.nombre} ${paciente.apellido}*, te informamos que la siguiente cita médica ha sido *cancelada*:`
    };

    const mensaje = [
        encabezados[tipo] || '🏥 *Notificación de Cita - SIGCMI*',
        ``,
        descripciones[tipo] || `Hola *${paciente.nombre} ${paciente.apellido}*, hay una actualización sobre tu cita:`,
        ``,
        `📅 *Día:* ${fechaTexto}`,
        `⏰ *Hora:* ${horaTexto}`,
        `👨‍⚕️ *Profesional:* Dr(a). ${medico.nombre} ${medico.apellido}`,
        `🩺 *Especialidad:* ${especialidad}`,
        `📝 *Motivo:* ${motivoTexto}`,
        ``,
        `_Mensaje automático de SIGCMI. No responder a este chat._`
    ].join('\n');

    return await enviarTextoWhatsApp(paciente.telefono, mensaje);
};

// 3. Alerta inmediata al médico cuando un paciente agenda una nueva solicitud
export const enviarAlertaNuevaCitaMedicoWhatsApp = async ({ medico, paciente, cita }) => {
    if (!medico?.telefono || !paciente) return false;

    const fechaTexto = formatearFechaNatural(cita.fecha);
    const horaTexto = formatearHoraNatural(cita.hora);
    const especialidad = cita.especialidad || medico.especialidad || 'General';
    const motivoTexto = cita.motivo ? String(cita.motivo).trim() : 'Consulta médica';

    const mensaje = [
        `🩺 *Nueva Solicitud de Cita Pendiente - SIGCMI*`,
        ``,
        `Hola *Dr(a). ${medico.nombre} ${medico.apellido}*, el paciente *${paciente.nombre} ${paciente.apellido}* ha solicitado una consulta y está a la espera de tu aprobación:`,
        ``,
        `📅 *Día:* ${fechaTexto}`,
        `⏰ *Hora:* ${horaTexto}`,
        `🏥 *Especialidad:* ${especialidad}`,
        `📝 *Motivo:* ${motivoTexto}`,
        ``,
        `Ingresa a tu panel médico en *SIGCMI* o revisa tu correo electrónico para aprobar o rechazar la solicitud.`,
        `_Mensaje automático de SIGCMI. No responder a este chat._`
    ].join('\n');

    return await enviarTextoWhatsApp(medico.telefono, mensaje);
};