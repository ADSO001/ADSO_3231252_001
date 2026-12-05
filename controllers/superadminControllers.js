import db from '../config/db.js';
import { Cita, HistoriaClinica } from '../models/index.js';
import { eliminarRegistroClinico } from '../helpers/eliminarRegistroClinico.js';

const idValido = (tipo, id) => tipo === 'cita'
  ? /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  : /^[1-9]\d{0,9}$/.test(id) && Number(id) <= 2147483647;
const destino = (tipo, pacienteId) => tipo === 'cita' ? '/appointmentScheduleAdmin'
  : pacienteId ? `/patientManagement/${pacienteId}` : '/admin/historias-archivadas';

export const confirmarEliminacion = tipo => async (req, res, next) => {
  const id = req.params.id;
  if (!idValido(tipo, id)) return res.status(400).send('Identificador no válido.');
  try {
    const registro = await (tipo === 'cita' ? Cita : HistoriaClinica).findByPk(id, {
      attributes: tipo === 'cita' ? ['id','fecha','hora','paciente_id'] : ['id','fecha_elaboracion','paciente_id']
    });
    if (!registro) return res.status(404).send('Registro no encontrado.');
    return res.render('confirmarEliminacion', { tipo, registro, csrfToken: req.csrfToken(),
      volver: tipo === 'cita' ? destino(tipo) : `/historia-clinica/${id}` });
  } catch (error) { return next(error); }
};

export const eliminarRegistro = tipo => async (req, res) => {
  const id = req.params.id;
  if (!idValido(tipo, id) || req.body?.confirmacion !== 'eliminar') return res.status(400).send('Identificador o confirmación no válida.');
  try {
    const resultado = await eliminarRegistroClinico({ db, Cita, HistoriaClinica }, tipo, id, req.usuario.id);
    if (resultado.estado === 'no_encontrado') return res.status(404).send('Registro no encontrado.');
    if (resultado.estado === 'relacion') return res.status(409).send('Existen relaciones adicionales que requieren revisión. No se eliminó ningún registro.');
    return res.redirect(303, destino(tipo, resultado.pacienteId) + '?eliminado=1');
  } catch (error) {
    console.error('Error al eliminar registro clínico:', error.name, error.original?.code);
    return res.status(500).send('No fue posible eliminar el registro. No se guardaron cambios.');
  }
};
