import express from 'express';
import fs from 'fs';
import path from 'path';
import csurf from 'csurf';
import rutaMedico from '../middleware/rutaMedico.js';
import uploadMedicalFiles from '../middleware/subirDocumento.js';
import protegerRuta from '../middleware/protegerRuta.js';
import { 
    formularioMedico, 
    medicalPanel, 
    formularioRegistroMedico, 
    registrarMedico,
    miAgendaSemanal
} from '../controllers/medicalControllers.js';

const router = express.Router();
const csrfMultipart = csurf({ cookie: true });

const limpiarArchivosSubidos = (files) => {
    if (!files) return;
    for (const campo of ['documento_verificacion', 'foto']) {
        const archivo = files[campo]?.[0]?.filename;
        if (archivo) {
            const ruta = path.join(process.cwd(), 'public/uploads/documentos', archivo);
            if (fs.existsSync(ruta)) fs.unlinkSync(ruta);
        }
    }
};

router.get('/medicalRegistration', formularioRegistroMedico);


router.post('/medicalRegistration', (req, res, next) => {
    uploadMedicalFiles(req, res, (err) => {
        if (err) {
            const csrfTokenSeguro = typeof req.csrfToken === 'function' ? req.csrfToken() : (req.body && req.body._csrf ? req.body._csrf : '');

            return res.render('medicalRegistration', {
                pagina: 'Registro de Médico - SIGCMI',
                csrfToken: csrfTokenSeguro,
                errores: [{ msg: err.message }],
                usuario: req.body
            });
        }
        next();
    });
}, (req, res, next) => {
    csrfMultipart(req, res, (err) => {
        if (err) {
            limpiarArchivosSubidos(req.files);
            return res.status(403).send('Token CSRF inválido o ausente.');
        }
        return next();
    });
}, registrarMedico);


router.get('/formularioMedico', formularioMedico);


router.get('/medicalPanel', rutaMedico, medicalPanel);


router.get('/medico/mi-agenda', protegerRuta, rutaMedico, miAgendaSemanal);
export default router;