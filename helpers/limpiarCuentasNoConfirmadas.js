import { Op } from "sequelize";
import { Usuario } from "../models/index.js";

const EXPIRACION_CONFIRMACION_MS = 2 * 60 * 60 * 1000; // 2 horas

export const eliminarPacientesNoConfirmadosExpirados = async () => {
    try {
        const limiteFecha = new Date(Date.now() - EXPIRACION_CONFIRMACION_MS);

        const eliminados = await Usuario.destroy({
            where: {
                rol: "paciente",
                confirmado: false,
                createdAt: {
                    [Op.lt]: limiteFecha
                }
            }
        });

        if (eliminados > 0) {
            console.log(`[Limpieza] Se eliminaron ${eliminados} cuenta(s) de paciente no confirmadas tras 2 horas.`);
        }
    } catch (error) {
        console.error("Error al limpiar cuentas de pacientes no confirmadas:", error);
    }
};

export const iniciarLimpiezaAutomaticaCuentas = () => {
    // Ejecuta una revisión apenas arranca el servidor
    eliminarPacientesNoConfirmadosExpirados();

    // Repite la revisión cada 10 minutos
    const INTERVALO_MS = 10 * 60 * 1000;
    const timer = setInterval(eliminarPacientesNoConfirmadosExpirados, INTERVALO_MS);
    timer.unref();
};