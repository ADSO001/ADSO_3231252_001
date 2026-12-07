import express from 'express';
import protegerRuta from '../middleware/protegerRuta.js';
import rutaAdmin from '../middleware/rutaAdmin.js';
import { Op } from "sequelize";
import db from '../config/db.js';
import { filtrarHistoriasArchivadas } from '../helpers/filtroHistoriasArchivadas.js';
import { eliminarCuenta } from '../helpers/eliminarCuenta.js';
import { Usuario, Cita, HistoriaClinica } from '../models/index.js';
import { validarContacto } from '../helpers/estadoCuenta.js';
const router = express.Router();
const roles = ['paciente', 'medico'];
const propio = (req,res,next) => roles.includes(req.usuario.rol) ? next() : res.status(403).send('Esta opción es exclusiva de pacientes y médicos.');
const renderPerfil = (req,res,extra={}) => res.render('miPerfil', { usuario:req.usuario, csrfToken:req.csrfToken(), ...extra });
router.get('/mi-perfil', protegerRuta, propio, (req,res)=>renderPerfil(req,res,{ guardado:req.query.guardado==='1' }));
router.post('/mi-perfil', protegerRuta, propio, async (req,res)=>{
    const { valores, errores } = validarContacto(req.body,req.usuario.rol);
    if(errores.length) { res.status(400); return renderPerfil(req,res,{errores}); }
    if (req.usuario.rol === 'medico' && valores.direccion_consultorio !== req.usuario.direccion_consultorio && !Object.hasOwn(valores, 'latitud_consultorio')) {
        valores.latitud_consultorio = null;
        valores.longitud_consultorio = null;
    }
    try {
        await req.usuario.update(valores,{fields:Object.keys(valores)});
        return res.redirect(303,'/mi-perfil?guardado=1');
    } catch (error) { console.error('Error al actualizar perfil:',error.message); res.status(500); return renderPerfil(req,res,{errores:['No pudimos guardar los cambios. Inténtalo nuevamente.']}); }
});
router.get('/admin/configuracion', protegerRuta, rutaAdmin, async (req,res) => {
    try {
        const cuentas = await Usuario.findAll({where:{rol:{[Op.in]:roles},estado_cuenta:{[Op.ne]:'eliminada'}},attributes:['id','nombre','apellido','email','rol','estado_cuenta','estado_aprobacion'],order:[['nombre','ASC'],['apellido','ASC']]});
        return res.render('configuracionAdmin',{cuentas,usuario:req.usuario,csrfToken:req.csrfToken(),cuenta:req.query.cuenta});
    } catch(error){ console.error('Error al consultar cuentas:',error.message); return res.status(500).send('No fue posible consultar las cuentas. Inténtalo nuevamente.'); }
});
router.get('/admin/historias-archivadas', protegerRuta, rutaAdmin, async (req,res)=>{
    try { const historias=await HistoriaClinica.findAll({where:{[Op.or]:[{paciente_id:null},{medico_id:null}]},order:[['fecha_elaboracion','DESC']]}); return res.render('historiasArchivadas',{...filtrarHistoriasArchivadas(historias, req.query.medico),usuario:req.usuario,eliminado:req.query.eliminado === "1"}); } catch(error) { return res.status(500).send('No fue posible consultar las historias archivadas.'); }
});
router.post('/admin/cuentas/:id/estado', protegerRuta,rutaAdmin,async(req,res)=>{
    const accion=req.body.accion;
    if(!['desactivar','reactivar','eliminar'].includes(accion) || !/^\d+$/.test(req.params.id)) return res.status(400).send('Acción no válida.');
    try {
        const destino='/admin/configuracion';
        if (accion === 'eliminar') {
            const resultado = await eliminarCuenta({ db, Usuario, Cita, HistoriaClinica, Op }, req.params.id);
            return res.redirect(303, destino+'?cuenta='+resultado);
        }
        const cuenta=await Usuario.findByPk(req.params.id);
        if(!cuenta || !roles.includes(cuenta.rol) || cuenta.estado_cuenta==='eliminada') return res.status(404).send('Cuenta no disponible.');
        const estado={desactivar:'inactiva',reactivar:'activa'}[accion];
        const [actualizadas] = await Usuario.update({estado_cuenta:estado,...((cuenta.confirmado || estado === 'eliminada') ? {token:null} : {})},{where:{id:cuenta.id,estado_cuenta:{[Op.ne]:'eliminada'}}});
        if (!actualizadas) return res.status(409).send('La cuenta ya no está disponible. Actualiza la página.');
        await cuenta.reload();
        if (cuenta.estado_cuenta !== estado) return res.status(409).send('El estado cambió durante la operación. Actualiza la página.');
        return res.redirect(303,destino+'?cuenta='+estado);
    } catch(error){ const codigo = error.original?.code || error.parent?.code; console.error('Error al gestionar cuenta:', { tipo: error.name, codigo, restriccion: error.original?.constraint || error.parent?.constraint }); const motivo = ['42703','23502','42P01'].includes(codigo) ? 'migracion' : (codigo === '23503' || error.name === 'SequelizeForeignKeyConstraintError' ? 'historial' : 'error'); return res.redirect(303,'/admin/configuracion?cuenta='+motivo);  }
});
export default router;
