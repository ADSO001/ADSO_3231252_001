import { cuentaActiva } from "../helpers/estadoCuenta.js";
import { esAdministrador } from "../helpers/roles.js";
import jwt from "jsonwebtoken";
import Usuario from "../models/usuarios.js";

const COOKIE_OPCIONES = {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/"
};

const LIMITE_INACTIVIDAD_STAFF_MS = 15 * 60 * 1000;    // 15 min: médicos y administradores
const LIMITE_INACTIVIDAD_PACIENTE_MS = 25 * 60 * 1000; // 25 min: pacientes

const obtenerLimiteInactividad = (rol) =>
    esAdministrador(rol) || rol === "medico"
        ? LIMITE_INACTIVIDAD_STAFF_MS
        : LIMITE_INACTIVIDAD_PACIENTE_MS;

const protegerRuta = async (req, res, next) => {
    res.set?.({
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, private",
        "Pragma": "no-cache",
        "Expires": "0",
        "Surrogate-Control": "no-store"
    });

    const token = req.cookies._token;

    if (!token) {
        return res.redirect("/login");
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const usuario = await Usuario.findByPk(decoded.id, {
            attributes: { exclude: ["password", "token"] }
        });

        if (!cuentaActiva(usuario)) {
            res.clearCookie("_token", COOKIE_OPCIONES);
            res.clearCookie("_ultima_actividad", COOKIE_OPCIONES);
            return res.redirect(usuario?.estado_cuenta === "inactiva" ? "/login?estado=inactiva" : usuario?.estado_cuenta === "eliminada" ? "/login?estado=eliminada" : "/login");
        }

        const ultimaActividad = Number(req.cookies?._ultima_actividad || 0);
        const limiteMs = obtenerLimiteInactividad(usuario.rol);

        if (ultimaActividad > 0 && Date.now() - ultimaActividad > limiteMs) {
            res.clearCookie("_token", COOKIE_OPCIONES);
            res.clearCookie("_ultima_actividad", COOKIE_OPCIONES);

            if (req.headers.accept?.includes("application/json") && !req.headers.accept?.includes("text/html")) {
                return res.status(401).json({ error: "Sesión cerrada por inactividad.", activa: false, motivo: "inactividad" });
            }
            return res.redirect("/login?motivo=inactividad");
        }

        res.cookie("_ultima_actividad", String(Date.now()), COOKIE_OPCIONES);
        req.usuario = usuario;
        return next();
    } catch (error) {
        console.log("⚠️ Error al verificar el token:", error.message);
        res.clearCookie("_token", COOKIE_OPCIONES);
        res.clearCookie("_ultima_actividad", COOKIE_OPCIONES);
        return res.redirect("/login");
    }
};

export default protegerRuta;