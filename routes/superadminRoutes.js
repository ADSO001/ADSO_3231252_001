import express from 'express';
import protegerRuta from '../middleware/protegerRuta.js';
import rutaSuperadmin from '../middleware/rutaSuperadmin.js';
import { confirmarEliminacion, eliminarRegistro } from '../controllers/superadminControllers.js';

const router = express.Router();
for (const [recurso, tipo] of [['citas', 'cita'], ['historias', 'historia']]) {
  const ruta = `/superadmin/${recurso}/:id/eliminar`;
  router.get(ruta, protegerRuta, rutaSuperadmin, confirmarEliminacion(tipo));
  router.post(ruta, protegerRuta, rutaSuperadmin, eliminarRegistro(tipo));
}
export default router;
