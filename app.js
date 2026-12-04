import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import csurf from "csurf";
import cookieParser from "cookie-parser";
import usuariosRouter from "./routes/usuariosRoutes.js";
import medicalRouter from "./routes/medicalRoutes.js";
import adminRouter from "./routes/adminRoutes.js";
import citaRouter from "./routes/citaRoutes.js";
import historiaClinicaRouter from "./routes/historiaClinicaRoutes.js";
import superadminRouter from "./routes/superadminRoutes.js";
import perfilRouter from "./routes/perfilRoutes.js";

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());

// Excepción de CSRF para multipart/form-data y para el Webhook externo de Meta WhatsApp
app.use((req, res, next) => {
  if (
    (!/^\/superadmin(?:\/|$)/i.test(req.path) && req.headers['content-type'] && req.headers['content-type'].includes('multipart/form-data')) ||
    req.path === '/webhook/whatsapp'
  ) {
    return next();
  }
  csurf({ cookie: true })(req, res, next);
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
      const scriptTag = `<script src="/js/sesionSync.js" data-autenticado="${autenticado}"></script>`;

      let htmlFinal = typeof html === "string" ? html : String(html);

      if (htmlFinal.includes("</head>") && !/<link[^>]+rel=["'][^"']*icon[^"']*["']/i.test(htmlFinal)) {
        htmlFinal = htmlFinal.replace("</head>", `  ${faviconTag}\n</head>`);
      }

      htmlFinal = htmlFinal.includes("</body>")
        ? htmlFinal.replace("</body>", `  ${scriptTag}\n</body>`)
        : `${htmlFinal}\n${scriptTag}`;

      if (callback) return callback(null, htmlFinal);
      res.send(htmlFinal);
    });
  };

  next();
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