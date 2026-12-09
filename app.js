import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import csurf from "csurf";
import cookieParser from "cookie-parser";
import protegerRuta from "./middleware/protegerRuta.js";
import { esAdministrador } from "./helpers/roles.js";
import { Usuario } from "./models/index.js";
import usuariosRouter from "./routes/usuariosRoutes.js";
import medicalRouter from "./routes/medicalRoutes.js";
import adminRouter from "./routes/adminRoutes.js";
import citaRouter from "./routes/citaRoutes.js";
import historiaClinicaRouter from "./routes/historiaClinicaRoutes.js";
import superadminRouter from "./routes/superadminRoutes.js";
import perfilRouter from "./routes/perfilRoutes.js";

import { crearBuscador, validarBusqueda } from "./helpers/busquedaDirecciones.js";

const app = express();
const buscarDirecciones = crearBuscador();
app.disable("x-powered-by");

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Cabeceras básicas de seguridad HTTP
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());

const csrfProtection = csurf({ cookie: true });

// Excepción de CSRF únicamente para POST /medicalRegistration multipart (se valida tras Multer)
// y para el Webhook externo de Meta WhatsApp
app.use((req, res, next) => {
  const esRegistroMedicoMultipart =
    req.method === 'POST' &&
    req.path === '/medicalRegistration' &&
    Boolean(req.headers['content-type'] && req.headers['content-type'].includes('multipart/form-data'));

  if (esRegistroMedicoMultipart || req.path === '/webhook/whatsapp') {
    return next();
  }
  return csrfProtection(req, res, next);
});

// Proteger documentos subidos antes de servir archivos estáticos públicos
app.use('/uploads/documentos', protegerRuta, async (req, res, next) => {
  const nombreArchivo = path.basename(req.path || '');
  if (!nombreArchivo || nombreArchivo === '.' || nombreArchivo === '..') {
    return res.status(400).send('Archivo no válido.');
  }

  if (esAdministrador(req.usuario?.rol)) {
    return next();
  }

  if (path.extname(nombreArchivo).toLowerCase() === '.pdf') {
    return res.status(403).send('No tienes autorización para acceder a este documento.');
  }

  try {
    const esDocumentoVerificacion = await Usuario.findOne({
      where: { documento_verificacion: nombreArchivo },
      attributes: ['id']
    });
    if (esDocumentoVerificacion) {
      return res.status(403).send('No tienes autorización para acceder a este documento.');
    }
    return next();
  } catch (error) {
    console.error('Error al verificar permisos del documento:', error.message);
    return res.status(500).send('No fue posible validar el acceso al archivo.');
  }
});

app.use(express.static(path.join(__dirname, 'public')));

// Favicon corporativo SIGCMI
app.get('/favicon.ico', (req, res) => {
  res.type('image/png').sendFile(path.join(__dirname, 'public', 'img', 'favicon.png'));
});

app.set("view engine", "pug");
app.set("views", path.join(__dirname, "views"));

// Inyectar favicon, sesionSync.js y cabeceras anti-caché en vistas
app.use((req, res, next) => {
  const renderOriginal = res.render.bind(res);

  res.render = (vista, opciones, callback) => {
    if (typeof opciones === "function") {
      callback = opciones;
      opciones = {};
    }

    const autenticado = Boolean(req.usuario);
    const rolUsuario = req.usuario?.rol || "";

    if (autenticado) {
      res.set({
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, private",
        "Pragma": "no-cache",
        "Expires": "0",
        "Surrogate-Control": "no-store"
      });
    }

    renderOriginal(vista, opciones, (err, html) => {
      if (err) {
        if (callback) return callback(err);
        return next(err);
      }

      const faviconTag = '<link rel="icon" href="/img/favicon.png" type="image/png">';
      const scriptTag = `<script src="/js/sesionSync.js" data-autenticado="${autenticado}" data-rol="${rolUsuario}"></script>`;

      let htmlFinal = typeof html === "string" ? html : String(html);

      if (htmlFinal.includes("</head>") && !/<link[^>]+rel=["'][^"']*icon[^"']*["']/i.test(htmlFinal)) {
        htmlFinal = htmlFinal.replace("</head>", `  ${faviconTag}\n</head>`);
      }

      // El asistente usa solo el rol validado por el servidor. No recibe datos personales.
      const rolChat = req.usuario?.rol || (vista === 'help' ? opciones?.usuario?.rol : null);
      const rolSeguro = ['paciente', 'medico', 'admin', 'superadmin'].includes(rolChat) ? rolChat : 'invitado';
      const vistasPublicasChat = ['mainview', 'login', 'pacientRegistration', 'medicalRegistration', 'forgotPassword', 'help'];
      const mostrarChat = Boolean(req.usuario) || vistasPublicasChat.includes(vista);
      const chatTag = mostrarChat ? `<script type="module" src="/js/chatbot.js" data-sig-chatbot data-rol="${rolSeguro}"></script>` : '';
      htmlFinal = htmlFinal.includes("</body>")
        ? htmlFinal.replace("</body>", `  ${scriptTag}\n  ${chatTag}\n</body>`)
        : `${htmlFinal}\n${scriptTag}`;

      if (callback) return callback(null, htmlFinal);
      res.send(htmlFinal);
    });
  };

  next();
});

// Búsqueda pública para el formulario de registro médico; cuota compartida y caché en el servidor.
app.get('/api/ubicaciones/buscar', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const consulta = validarBusqueda(req.query.q, req.query.ciudad ?? '');
  if (!consulta) return res.status(400).json({ error: 'Consulta inválida.' });
  try {
    return res.json(await buscarDirecciones(consulta.q, consulta.ciudad));
  } catch {
    return res.status(503).json({ error: 'No se pudo buscar la dirección.' });
  }
});

// Rutas
app.get('/', (req, res) => {
  res.send('Hello World!');
});

app.use("/", superadminRouter);
app.use("/", perfilRouter);
app.use("/", usuariosRouter);
app.use("/", medicalRouter);
app.use("/", adminRouter);
app.use("/", citaRouter);
app.use("/", historiaClinicaRouter);

export default app;