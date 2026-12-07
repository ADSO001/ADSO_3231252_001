import { esAdministrador } from '../helpers/roles.js';
import { ocultarCorreo } from "../helpers/ocultarCorreo.js";
import { cuentaActiva } from "../helpers/estadoCuenta.js";
import { check, validationResult } from "express-validator";
import { Op } from "sequelize";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Usuario, Cita, HistoriaClinica } from "../models/index.js";
import { generarJWT, generarId } from "../helpers/tokens.js";
import { emailRegistro, emailOlvidePassword } from "../helpers/emails.js";

const COOKIE_OPCIONES = {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/"
};

const DURACION_COOKIE_MS = 7 * 24 * 60 * 60 * 1000; // 7 días

const obtenerFechaHoyBogotaISO = () => {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
};

const cancelarCitasVencidasPaciente = async (pacienteId) => {
    const hoyISO = obtenerFechaHoyBogotaISO();
    await Cita.update(
        {
            estado: 'cancelada',
            motivo_cambio: 'Cancelada automáticamente al pasar la fecha acordada.',
            token_decision_hash: null,
            token_decision_expira: null
        },
        {
            where: {
                paciente_id: pacienteId,
                fecha: { [Op.lt]: hoyISO },
                estado: { [Op.in]: ['pendiente', 'confirmada'] }
            }
        }
    );
};

const redirigirPorRol = (res, rol) => {
    if (esAdministrador(rol)) return res.redirect("/adminPanel");
    if (rol === "medico") return res.redirect("/medicalPanel");
    return res.redirect("/patientPanel");
};

const obtenerUsuarioActivo = async (req) => {
    const token = req.cookies?._token;
    if (!token) return null;

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const usuario = await Usuario.findByPk(decoded.id, {
            attributes: { exclude: ["password", "token"] }
        });
        return cuentaActiva(usuario) ? usuario : null;
    } catch {
        return null;
    }
};

const formularioLogin = async (req, res) => {
    const usuarioActivo = await obtenerUsuarioActivo(req);
    if (usuarioActivo) {
        return redirigirPorRol(res, usuarioActivo.rol);
    }

    if (req.cookies?._token) {
        res.clearCookie("_token", COOKIE_OPCIONES);
    }
    if (req.cookies?._ultima_actividad) {
        res.clearCookie("_ultima_actividad", COOKIE_OPCIONES);
    }

    let erroresLogin;
    if (req.query.estado === "inactiva") {
        erroresLogin = [{ msg: "Tu cuenta está desactivada. Comunícate con el administrador de SIGCMI para solicitar su reactivación." }];
    } else if (req.query.estado === "eliminada") {
        erroresLogin = [{ msg: "Tu cuenta fue eliminada y ya no tiene acceso a SIGCMI." }];
    } else if (req.query.motivo === "inactividad") {
        erroresLogin = [{ msg: "Tu sesión se cerró automáticamente por inactividad para proteger tu información." }];
    }

    res.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    return res.render("login", {
        autenticado: false,
        errores: erroresLogin,
        tituloPagina: "Inicio de Sesión",
        csrfToken: req.csrfToken()
    });
};

const cerrarSesion = (req, res) => {
    res.clearCookie("_token", COOKIE_OPCIONES);
    res.clearCookie("_ultima_actividad", COOKIE_OPCIONES);
    const motivo = req.query?.motivo === "inactividad" ? "?motivo=inactividad" : "";
    return res.redirect(`/login${motivo}`);
};

const formularioRegistro = async (req, res) => {
    const usuarioActivo = await obtenerUsuarioActivo(req);
    if (usuarioActivo) {
        return redirigirPorRol(res, usuarioActivo.rol);
    }

    return res.render("pacientRegistration", {
        tituloPagina: "Registro de Paciente",
        csrfToken: req.csrfToken()
    });
};

const vistaPrincipal = (req, res) => {
    res.render("mainview", {
        tituloPagina: "Inicio",
        csrfToken: req.csrfToken()
    });
};

const verPatientPanel = async (req, res) => {
    const pacienteId = req.usuario.id;

    try {
        // Cancela automáticamente citas cuya fecha ya pasó antes de consultarlas
        await cancelarCitasVencidasPaciente(pacienteId);

        const { especialidad } = req.query;
        const condicionesMedicos = {
            rol: 'medico',
            estado_aprobacion: 'aprobado', estado_cuenta: 'activa'
        };

        if (especialidad && especialidad.trim() !== '') {
            condicionesMedicos.especialidad = especialidad.trim();
        }

        const resultados = await Promise.allSettled([
            Usuario.findAll({
                where: condicionesMedicos,
                attributes: { exclude: ['password', 'token'] }
            }),
            Usuario.findAll({
                attributes: ['especialidad'],
                where: {
                    rol: 'medico',
                    estado_aprobacion: 'aprobado', estado_cuenta: 'activa',
                    especialidad: { [Op.not]: null }
                },
                group: ['especialidad']
            }),
            Cita.findAll({
                where: {
                    paciente_id: pacienteId,
                    estado: { [Op.ne]: 'cancelada' }
                },
                include: [{
                    model: Usuario,
                    as: 'medico',
                    attributes: ['nombre', 'apellido', 'especialidad', 'horarios_detalle', 'direccion_consultorio', 'direccion'],
                    required: false
                }],
                order: [['fecha', 'ASC'], ['hora', 'ASC']]
            }),
           
            HistoriaClinica.findAll({
                where: { paciente_id: pacienteId },
                include: [
                    { model: Cita, as: 'cita', attributes: ['id', 'fecha', 'hora', 'motivo'], required: false },
                    { model: Usuario, as: 'medico', attributes: ['nombre', 'apellido', 'especialidad', 'tarjeta_profesional'], required: false }
                ],
                order: [['fecha_elaboracion', 'DESC']]
            })
        ]);

        const obtenerValor = (resultado, nombre) => {
            if (resultado.status === 'fulfilled') return resultado.value;
            console.error(`No se pudieron cargar ${nombre}:`, resultado.reason);
            return [];
        };

        const medicos = obtenerValor(resultados[0], 'los médicos');
        const medicosDisponibles = obtenerValor(resultados[1], 'las especialidades');
        const misCitas = obtenerValor(resultados[2], 'las citas del paciente');
        const historiasClinicas = obtenerValor(resultados[3], 'las historias clínicas');
        const especialidades = medicosDisponibles.map(m => m.especialidad).filter(Boolean);

        return res.render("patientPanel", {
            tituloPagina: "Panel del Paciente",
            usuario: req.usuario,
            medicos,
            especialidades,
            citas: misCitas,
            historiasClinicas,
            especialidadSeleccionada: especialidad || '',
            pestanaInicial: Object.prototype.hasOwnProperty.call(req.query, 'especialidad') ? 'buscar' : 'citas',
            csrfToken: req.csrfToken()
        });
    } catch (error) {
        console.error('Error general al cargar el panel del paciente:', error);
        return res.status(500).send('No fue posible cargar el portal del paciente. Inténtalo nuevamente.');
    }
};

const registrar = async (req, res) => {
    await check("password")
        .isLength({ min: 8, max: 72 }).withMessage("La contraseña debe tener entre 8 y 72 caracteres")
        .matches(/[a-z]/).withMessage("La contraseña debe incluir al menos una letra minúscula")
        .matches(/[A-Z]/).withMessage("La contraseña debe incluir al menos una letra mayúscula")
        .matches(/\d/).withMessage("La contraseña debe incluir al menos un número")
        .matches(/[^A-Za-z0-9\s]/).withMessage("La contraseña debe incluir al menos un carácter especial")
        .run(req);

    await check("repeat_password")
        .equals(req.body.password).withMessage("Las contraseñas no coinciden")
        .run(req);

    await check("numero_documento")
        .trim()
        .notEmpty().withMessage("El número de documento es obligatorio")
        .run(req);

    await check("confirmar_documento")
        .trim()
        .notEmpty().withMessage("Debes confirmar tu número de documento")
        .custom((value, { req }) => value === (req.body.numero_documento || "").trim())
        .withMessage("Los números de documento no coinciden")
        .run(req);

    let resultado = validationResult(req);

    if (!resultado.isEmpty()) {
        return res.render("pacientRegistration", {
            tituloPagina: "Registro de Paciente",
            csrfToken: req.csrfToken(),
            errores: resultado.array(),
            usuario: req.body
        });
    }

    const { 
        nombre, apellido, email, telefono, fecha_nacimiento, 
        password, genero, tipo_documento, numero_documento, 
        direccion, telefono_emergencia 
    } = req.body;

    try {
        const existeUsuario = await Usuario.findOne({ 
            where: { 
                [Op.or]: [
                    { email },
                    { numero_documento }
                ]
            } 
        });

        if (existeUsuario) {
            const msgError = existeUsuario.email === email 
                ? "El correo electrónico ya se encuentra registrado" 
                : "El número de documento ya se encuentra registrado";

            return res.render("pacientRegistration", {
                tituloPagina: "Registro de Paciente",
                csrfToken: req.csrfToken(),
                errores: [{ msg: msgError }],
                usuario: req.body
            });
        }

        const usuario = await Usuario.create({
            nombre,
            apellido,
            email,
            telefono,
            fecha_nacimiento,
            password,
            genero,
            tipo_documento,
            numero_documento,
            direccion,
            telefono_emergencia,
            token: generarId(),
            confirmado: false
        });

        emailRegistro({
            nombre: usuario.nombre,
            email: usuario.email,
            token: usuario.token
        }).catch(error => console.error(error));

        return res.render("templates/mensaje", {
            tituloPagina: "Cuenta Creada Correctamente",
            tipoMensaje: "registro",
            correo: ocultarCorreo(usuario.email),
            mensaje: "Hemos enviado un correo de confirmación, presiona en el enlace para activar tu cuenta."
        });

    } catch (error) {
        console.error(error);

        if (error.name === 'SequelizeUniqueConstraintError') {
            return res.render("pacientRegistration", {
                tituloPagina: "Registro de Paciente",
                csrfToken: req.csrfToken(),
                errores: [{ msg: "El correo o el número de documento ya están en uso." }],
                usuario: req.body
            });
        }

        return res.render("pacientRegistration", {
            tituloPagina: "Registro de Paciente",
            csrfToken: req.csrfToken(),
            errores: [{ msg: `Error del servidor: ${error.message || error}` }],
            usuario: req.body
        });
    }
};

const confirmar = async (req, res) => {
    const { token } = req.params;
    const usuario = await Usuario.findOne({ where: { token } });

    if (!cuentaActiva(usuario)) {
        return res.render("confirmar", {
            tituloPagina: "Cuenta confirmada",
            mensaje: "Hubo un error al confirmar la cuenta",
            error: true
        });
    }
    const DOS_HORAS_MS = 2 * 60 * 60 * 1000;
    const tiempoTranscurrido = Date.now() - new Date(usuario.createdAt).getTime();

    if (usuario.rol === "paciente" && !usuario.confirmado && tiempoTranscurrido > DOS_HORAS_MS) {
        await usuario.destroy();
        return res.render("confirmar", {
            tituloPagina: "Enlace expirado",
            mensaje: "El plazo de 2 horas para confirmar tu cuenta expiró y el registro fue eliminado. Por favor, regístrate nuevamente.",
            error: true
        });
    }

    usuario.token = null;
    usuario.confirmado = true;
    await usuario.save();

    res.render("confirmar", {
        tituloPagina: "Cuenta confirmada",
        mensaje: "La cuenta se confirmó correctamente"
    });
};

const formularioOlvidePassword = (req, res) => {
    res.render("forgotPassword", {
        tituloPagina: "Olvidé la contraseña",
        csrfToken: req.csrfToken()
    });
};

const resetPassword = async (req, res) => {
    await check("email").isEmail().withMessage("Esto no parece un correo válido").run(req);
    
    let resultado = validationResult(req);

    if (!resultado.isEmpty()) {
        return res.render("forgotPassword", {
            tituloPagina: "Olvidó la contraseña",
            errores: resultado.array(),
            csrfToken: req.csrfToken()
        });
    }

    const { email } = req.body;
    const usuario = await Usuario.findOne({ where: { email } });
    
    if (!cuentaActiva(usuario)) {
        return res.render("forgotPassword", {
            tituloPagina: "Recuperar contraseña",
            csrfToken: req.csrfToken(),
            errores: [{ msg: "El email no existe" }]
        });
    }

    usuario.token = generarId();
    await usuario.save();

    emailOlvidePassword({
        nombre: usuario.nombre,
        email: usuario.email,
        token: usuario.token
    }).catch(error => console.error(error));

    res.render("templates/mensaje", {
        tituloPagina: "Restablecer la contraseña",
        tipoMensaje: "recuperacion",
        correo: ocultarCorreo(usuario.email),
        mensaje: "Hemos enviado un correo electrónico con las instrucciones."
    });
};

const comprobarToken = async (req, res) => {
    const { token } = req.params;
    const usuario = await Usuario.findOne({ where: { token } });

    if (!cuentaActiva(usuario)) {
        return res.render("confirmar", {
            tituloPagina: "Restablecer contraseña",
            mensaje: "Hubo un error al validar el token",
            error: true
        });
    }

    res.render("resetPassword", {
        tituloPagina: "Escribe tu nueva contraseña",
        csrfToken: req.csrfToken()
    });
};

const nuevaPassword = async (req, res) => {
    await check("password")
        .isLength({ min: 8, max: 72 }).withMessage("La contraseña debe tener entre 8 y 72 caracteres")
        .matches(/[a-z]/).withMessage("La contraseña debe incluir al menos una letra minúscula")
        .matches(/[A-Z]/).withMessage("La contraseña debe incluir al menos una letra mayúscula")
        .matches(/\d/).withMessage("La contraseña debe incluir al menos un número")
        .matches(/[^A-Za-z0-9\s]/).withMessage("La contraseña debe incluir al menos un carácter especial")
        .run(req);
    await check("repeat_password").equals(req.body.password).withMessage("Las contraseñas no coinciden").run(req);

    let resultado = validationResult(req);

    if (!resultado.isEmpty()) {
        return res.render("resetPassword", {
            tituloPagina: "Restablecer Contraseña",
            csrfToken: req.csrfToken(), 
            errores: resultado.array()
        });
    }

    const { token } = req.params;
    const { password } = req.body;

    const usuario = await Usuario.findOne({ where: { token } });

    if (!cuentaActiva(usuario)) {
        return res.render("confirmar", {
            tituloPagina: "Restablecer contraseña",
            mensaje: "Hubo un error al validar tu información, intenta de nuevo",
            error: true
        });
    }

    const salt = await bcrypt.genSalt(10);
    usuario.password = await bcrypt.hash(password, salt);
    usuario.token = null; 

    await usuario.save();

    res.render("confirmar", {
        tituloPagina: "Contraseña restablecida",
        mensaje: "¡La contraseña se cambió correctamente!"
    });
};

const autenticar = async (req, res) => {
    await check("email").isEmail().withMessage("El correo es obligatorio").run(req);
    await check("password").notEmpty().withMessage("La contraseña no puede estar vacía").run(req);

    let resultado = validationResult(req);

    if (!resultado.isEmpty()) {
        return res.render("login", {
            tituloPagina: "Iniciar Sesión",
            csrfToken: req.csrfToken(),
            errores: resultado.array()
        });
    }

    const { email, password } = req.body;
    const usuario = await Usuario.findOne({ where: { email } });

    if (!usuario) {
        return res.render("login", {
            tituloPagina: "Iniciar Sesión",
            csrfToken: req.csrfToken(),
            errores: [{ msg: "El usuario no existe" }]
        });
    }

    if (!cuentaActiva(usuario)) {
        res.clearCookie("_token", COOKIE_OPCIONES);
        res.clearCookie("_ultima_actividad", COOKIE_OPCIONES);
        const correcta = await usuario.verificarPassword(password);
        const msg = !correcta ? "Contraseña incorrecta" : usuario.estado_cuenta === "inactiva" ? "Tu cuenta está desactivada. Comunícate con el administrador de SIGCMI para solicitar su reactivación. No necesitas crear una cuenta nueva." : "Tu cuenta fue eliminada y ya no tiene acceso a SIGCMI. Comunícate con el administrador si necesitas ayuda.";
        return res.render("login", { tituloPagina: "Iniciar Sesión", csrfToken: req.csrfToken(), errores: [{ msg }] });
    }

    if (!usuario.confirmado) {
        const DOS_HORAS_MS = 2 * 60 * 60 * 1000;
        const tiempoTranscurrido = Date.now() - new Date(usuario.createdAt).getTime();

        if (usuario.rol === "paciente" && tiempoTranscurrido > DOS_HORAS_MS) {
            await usuario.destroy();
            return res.render("login", {
                tituloPagina: "Iniciar Sesión",
                csrfToken: req.csrfToken(),
                errores: [{ msg: "El tiempo de 2 horas para verificar tu cuenta expiró y tu registro fue eliminado. Regístrate de nuevo." }]
            });
        }

        return res.render("login", {
            tituloPagina: "Iniciar Sesión",
            csrfToken: req.csrfToken(),
            errores: [{ msg: "Tu cuenta aún no ha sido confirmada. Revisa tu correo (tienes 2 horas desde el registro)." }]
        });
    }

    const passwordCorrecto = await usuario.verificarPassword(password);
    if (!passwordCorrecto) {
        return res.render("login", {
            tituloPagina: "Iniciar Sesión",
            csrfToken: req.csrfToken(),
            errores: [{ msg: "Contraseña incorrecta" }]
        });
    }

    if (usuario.rol === 'medico' && usuario.estado_aprobacion !== 'aprobado') {
        return res.render("login", {
            tituloPagina: "Iniciar Sesión",
            csrfToken: req.csrfToken(),
            errores: [{ msg: "Tu cuenta de médico aún está en revisión por un administrador." }]
        });
    }

    const token = generarJWT({ 
        id: usuario.id, 
        nombre: usuario.nombre,
        rol: usuario.rol 
    });

    res.cookie("_token", token, {
        ...COOKIE_OPCIONES,
        maxAge: DURACION_COOKIE_MS
    });
    res.cookie("_ultima_actividad", String(Date.now()), COOKIE_OPCIONES);

    return redirigirPorRol(res, usuario.rol);
};

const verAgendaMedicoParaPaciente = async (req, res) => {
    try {
        const medicos = await Usuario.findAll({
            where: { rol: 'medico', estado_aprobacion: 'aprobado', estado_cuenta: 'activa' },
            attributes: ['id', 'nombre', 'apellido', 'especialidad', 'precio_consulta', 'direccion_consultorio']
        });

        const { medicoId, fecha, error, reprogramarId } = req.query;

        let citaReprogramar = null;
        if (reprogramarId) {
            citaReprogramar = await Cita.findOne({
                where: {
                    id: reprogramarId,
                    paciente_id: req.usuario.id,
                    estado: { [Op.in]: ['pendiente', 'confirmada'] }
                },
                include: [{
                    model: Usuario,
                    as: 'medico',
                    attributes: ['id', 'nombre', 'apellido', 'especialidad', 'direccion_consultorio']
                }]
            });
        }

        const medicoIdEfectivo = citaReprogramar ? citaReprogramar.medico_id : medicoId;
        const hoyBogotaISO = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });

        let fechaInicial = fecha;
        if (!fechaInicial && citaReprogramar && citaReprogramar.fecha >= hoyBogotaISO) {
            fechaInicial = citaReprogramar.fecha;
        }

        let fechaBase = fechaInicial ? new Date(`${fechaInicial}T12:00:00`) : new Date();
        
        let diaSemana = fechaBase.getDay();
        let diff = fechaBase.getDate() - diaSemana + (diaSemana === 0 ? -6 : 1);
        let lunes = new Date(fechaBase.setDate(diff));

        let diasSemana = [];
        const nombresDias = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábados', 'Domingos'];
        
        for (let i = 0; i < 7; i++) {
            let d = new Date(lunes);
            d.setDate(lunes.getDate() + i);
            
            let anio = d.getFullYear();
            let mes = String(d.getMonth() + 1).padStart(2, '0');
            let dia = String(d.getDate()).padStart(2, '0');
            let fechaISO = `${anio}-${mes}-${dia}`;
            
            diasSemana.push({
                nombre: nombresDias[i],
                fechaISO: fechaISO,
                texto: `${dia}/${mes}`
            });
        }

        let semAnteriorObj = new Date(lunes);
        semAnteriorObj.setDate(semAnteriorObj.getDate() - 7);
        let semSiguienteObj = new Date(lunes);
        semSiguienteObj.setDate(semSiguienteObj.getDate() + 7);

        const formatDateISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

        let citasMedico = [];
        let medicoSeleccionado = null;

        if (medicoIdEfectivo) {
            medicoSeleccionado = await Usuario.findOne({
                where: { id: medicoIdEfectivo, rol: "medico", estado_aprobacion: "aprobado", estado_cuenta: "activa" },
                attributes: { exclude: ['password', 'token'] }
            });
            
            citasMedico = await Cita.findAll({
                where: {
                    medico_id: medicoIdEfectivo,
                    estado: { [Op.in]: ['pendiente', 'confirmada'] }
                }
            });
        }

        res.render("patientScheduleAppointment", {
            usuario: req.usuario,
            medicos,
            medicoSeleccionado,
            citaReprogramar,
            citas: citasMedico,
            diasSemana,
            fechaAnterior: formatDateISO(semAnteriorObj),
            fechaSiguiente: formatDateISO(semSiguienteObj),
            ahoraMs: Date.now(),
            errorAgendamiento: error || null,
            csrfToken: req.csrfToken ? req.csrfToken() : null
        });

    } catch (error) {
        console.error("Error al cargar agenda para paciente:", error);
        res.redirect("/patientPanel");
    }
};

const verificarSesion = async (req, res) => {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    try {
        const decoded = jwt.verify(req.cookies?._token, process.env.JWT_SECRET);
        const usuario = await Usuario.findByPk(decoded.id, { attributes: ['id', 'rol', 'estado_cuenta'] });
        if (!cuentaActiva(usuario)) {
            res.clearCookie('_token', COOKIE_OPCIONES);
            res.clearCookie('_ultima_actividad', COOKIE_OPCIONES);
            return res.status(401).json({ activa: false, estado: usuario?.estado_cuenta });
        }

        const limiteMs = esAdministrador(usuario.rol) || usuario.rol === 'medico'
            ? 15 * 60 * 1000
            : 25 * 60 * 1000;

        const ultimaActividad = Number(req.cookies?._ultima_actividad || 0);
        if (ultimaActividad > 0 && Date.now() - ultimaActividad > limiteMs) {
            res.clearCookie('_token', COOKIE_OPCIONES);
            res.clearCookie('_ultima_actividad', COOKIE_OPCIONES);
            return res.status(401).json({ activa: false, motivo: 'inactividad' });
        }

        if (req.query?.activo === '1' || !ultimaActividad) {
            res.cookie('_ultima_actividad', String(Date.now()), COOKIE_OPCIONES);
        }

        return res.json({ activa: true, rol: usuario.rol, limiteMs });
    } catch {
        res.clearCookie('_token', COOKIE_OPCIONES);
        res.clearCookie('_ultima_actividad', COOKIE_OPCIONES);
        return res.status(401).json({ activa: false });
    }
};

const verAyuda = async (req, res) => {
    const usuarioActivo = await obtenerUsuarioActivo(req);
    return res.render("help", {
        tituloPagina: "Centro de Ayuda",
        usuario: usuarioActivo
    });
};

export { 
    formularioLogin,
    cerrarSesion,
    registrar, 
    formularioRegistro, 
    resetPassword, 
    formularioOlvidePassword, 
    comprobarToken, 
    nuevaPassword, 
    autenticar, 
    verPatientPanel, 
    confirmar,
    vistaPrincipal,
    verAgendaMedicoParaPaciente,
    verificarSesion,
    verAyuda
};