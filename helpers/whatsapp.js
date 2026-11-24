import https from 'node:https';

const fetchIPv4 = (url, options = {}) => {
    return new Promise((resolve, reject) => {
        const urlObj = new URL(url);
        const req = https.request(
            {
                hostname: urlObj.hostname,
                path: urlObj.pathname + urlObj.search,
                method: options.method || 'POST',
                headers: options.headers || {},
                family: 4,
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
            req.destroy(new Error('Timeout conectando por IPv4 a graph.facebook.com'));
        });
        req.on('error', reject);

        if (options.body) req.write(options.body);
        req.end();
    });
};

const formatearTelefonoCO = (telefono) => {
    if (!telefono) return null;
    let limpio = String(telefono).replace(/\D/g, '');
    if (limpio.length === 10 && limpio.startsWith('3')) {
        limpio = `57${limpio}`;
    }
    return limpio;
};

const enviarPeticionMeta = async (payload) => {
    const token = process.env.WHATSAPP_TOKEN;
    const phoneId = process.env.WHATSAPP_PHONE_ID;
    const version = process.env.WHATSAPP_VERSION || 'v21.0';

    if (!token || !phoneId) {
        console.warn('⚠️ Credenciales de WhatsApp no configuradas en el .env');
        return false;
    }

    const url = `https://graph.facebook.com/${version}/${phoneId}/messages`;

    try {
        const response = await fetchIPv4(url, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        const data = await response.json();
        if (!response.ok) {
            console.error('❌ Error API Meta WhatsApp:', JSON.stringify(data, null, 2));
            return false;
        }
        return true;
    } catch (error) {
        console.error('❌ Error de red enviando WhatsApp:', error);
        return false;
    }
};

// 1. Mensaje inicial de recordatorio (24 horas antes)
export const enviarRecordatorioCitaWhatsApp = async ({ paciente, medico, cita }) => {
    const numeroDestino = formatearTelefonoCO(paciente.telefono);
    if (!numeroDestino) return false;

    const horaFormateada = String(cita.hora).substring(0, 5);

    return await enviarPeticionMeta({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: numeroDestino,
        type: "interactive",
        interactive: {
            type: "button",
            header: {
                type: "text",
                text: "🏥 Recordatorio de Cita - SIGCMI"
            },
            body: {
                text: `Hola *${paciente.nombre} ${paciente.apellido}*,\n\nTe recordamos tu cita médica programada para mañana:\n\n📅 *Fecha:* ${cita.fecha}\n⏰ *Hora:* ${horaFormateada}\n👨‍⚕️ *Profesional:* Dr(a). ${medico.nombre} ${medico.apellido}\n🩺 *Especialidad:* ${cita.especialidad || 'General'}\n\nPor favor, selecciona cómo deseas gestionar tu cita:`
            },
            footer: {
                text: "Llega 15 minutos antes de tu consulta."
            },
            action: {
                buttons: [
                    { type: "reply", reply: { id: `CONFIRMAR_${cita.id}`, title: "✅ Confirmar" } },
                    { type: "reply", reply: { id: `REPROGRAMAR_${cita.id}`, title: "🔄 Reprogramar" } },
                    { type: "reply", reply: { id: `CANCELAR_${cita.id}`, title: "❌ Cancelar" } }
                ]
            }
        }
    });
};

// 2. Pregunta de seguridad antes de cancelar
export const enviarConfirmacionCancelacionWhatsApp = async ({ telefono, cita, medico }) => {
    const numeroDestino = formatearTelefonoCO(telefono);
    if (!numeroDestino) return false;

    const horaFormateada = String(cita.hora).substring(0, 5);

    return await enviarPeticionMeta({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: numeroDestino,
        type: "interactive",
        interactive: {
            type: "button",
            header: {
                type: "text",
                text: "⚠️ Confirmar Cancelación"
            },
            body: {
                text: `¿Estás seguro de que deseas cancelar tu cita con el *Dr(a). ${medico.nombre} ${medico.apellido}* del día *${cita.fecha}* a las *${horaFormateada}*?\n\nEsta acción liberará tu turno en la agenda.`
            },
            action: {
                buttons: [
                    { type: "reply", reply: { id: `SICANCELAR_${cita.id}`, title: "Sí, cancelar cita" } },
                    { type: "reply", reply: { id: `NOCANCELAR_${cita.id}`, title: "No, mantener cita" } }
                ]
            }
        }
    });
};

// 3. Opciones cuando el paciente decide NO cancelar
export const enviarOpcionesPostNoCancelarWhatsApp = async ({ telefono, cita, medico }) => {
    const numeroDestino = formatearTelefonoCO(telefono);
    if (!numeroDestino) return false;

    const horaFormateada = String(cita.hora).substring(0, 5);

    return await enviarPeticionMeta({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: numeroDestino,
        type: "interactive",
        interactive: {
            type: "button",
            body: {
                text: `¡Perfecto! Tu cita del *${cita.fecha}* a las *${horaFormateada}* con el *Dr(a). ${medico.nombre} ${medico.apellido}* sigue activa.\n\n¿Qué te gustaría hacer ahora?`
            },
            action: {
                buttons: [
                    { type: "reply", reply: { id: `CONFIRMAR_${cita.id}`, title: "✅ Confirmar cita" } },
                    { type: "reply", reply: { id: `REPROGRAMAR_${cita.id}`, title: "🔄 Reprogramar cita" } }
                ]
            }
        }
    });
};

// 4. Lista desplegable interactiva con horarios disponibles reales
export const enviarListaHorariosDisponiblesWhatsApp = async ({ telefono, cita, medico, slotsDisponibles }) => {
    const numeroDestino = formatearTelefonoCO(telefono);
    if (!numeroDestino) return false;

    // Convertimos los slots en filas válidas para la lista de WhatsApp (máximo 10)
    const filas = slotsDisponibles.slice(0, 10).map(slot => ({
        id: `NUEVOHORARIO_${cita.id}_${slot.fecha}_${slot.hora}`,
        title: `${slot.diaNombre} ${slot.fechaCorta} - ${slot.hora}`,
        description: `Disponible con Dr(a). ${medico.nombre} ${medico.apellido}`
    }));

    return await enviarPeticionMeta({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: numeroDestino,
        type: "interactive",
        interactive: {
            type: "list",
            header: {
                type: "text",
                text: "📅 Horarios Disponibles"
            },
            body: {
                text: `Selecciona una nueva fecha y hora disponible para reprogramar tu consulta con el *Dr(a). ${medico.nombre} ${medico.apellido}*:`
            },
            footer: {
                text: "Toca el botón inferior para ver las opciones."
            },
            action: {
                button: "Ver horarios",
                sections: [
                    {
                        title: "Próximos turnos libres",
                        rows: filas
                    }
                ]
            }
        }
    });
};

// 5. Mensaje de texto simple para cierres y agradecimientos
export const enviarTextoSimpleWhatsApp = async (telefono, mensaje) => {
    const numeroDestino = formatearTelefonoCO(telefono);
    if (!numeroDestino) return false;

    return await enviarPeticionMeta({
        messaging_product: "whatsapp",
        to: numeroDestino,
        type: "text",
        text: { body: mensaje }
    });
};