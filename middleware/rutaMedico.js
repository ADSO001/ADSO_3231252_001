import { cuentaActiva } from "../helpers/estadoCuenta.js";
import jwt from 'jsonwebtoken';
import Usuario from '../models/usuarios.js';

const COOKIE_OPCIONES = {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production'
};

const LIMITE_INACTIVIDAD_MEDICO_MS = 15 * 60 * 1000; // 15 min

const rutaMedico = async (req, res, next) => {

    const { _token } = req.cookies;

    if (!_token) {
        return res.redirect('/login');
    }

    try {

        const decoded = jwt.verify(_token, process.env.JWT_SECRET);
        const usuario = await Usuario.findByPk(decoded.id);

        if (!cuentaActiva(usuario)) {
            res.clearCookie('_token', COOKIE_OPCIONES);
            res.clearCookie('_ultima_actividad', COOKIE_OPCIONES);
            return res.redirect(usuario?.estado_cuenta === 'inactiva' ? '/login?estado=inactiva' : usuario?.estado_cuenta === 'eliminada' ? '/login?estado=eliminada' : '/login');
        }

        if (usuario.rol !== 'medico') {
            return res.redirect('/login');
        }

        const ultimaActividad = Number(req.cookies?._ultima_actividad || 0);
        if (ultimaActividad > 0 && Date.now() - ultimaActividad > LIMITE_INACTIVIDAD_MEDICO_MS) {
            res.clearCookie('_token', COOKIE_OPCIONES);
            res.clearCookie('_ultima_actividad', COOKIE_OPCIONES);

            if (req.headers.accept?.includes('application/json') && !req.headers.accept?.includes('text/html')) {
                return res.status(401).json({ error: 'Sesión cerrada por inactividad.', activa: false, motivo: 'inactividad' });
            }
            return res.redirect('/login?motivo=inactividad');
        }

        if (usuario.estado_aprobacion !== 'aprobado') {
            return res.render('mensajes/esperaAprobacion', {
                pagina: 'Cuenta en Revisión',
                mensaje: 'Tu cuenta de médico aún está siendo verificada por el administrador.'
            });
        }

        res.cookie('_ultima_actividad', String(Date.now()), COOKIE_OPCIONES);
        req.usuario = usuario;
        return next();

    } catch (error) {
        console.error("Error en rutaMedico:", error);
        res.clearCookie('_token', COOKIE_OPCIONES);
        res.clearCookie('_ultima_actividad', COOKIE_OPCIONES);
        return res.redirect('/login');
    }
};

export default rutaMedico;