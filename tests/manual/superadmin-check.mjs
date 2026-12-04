import test from 'node:test';
import assert from 'node:assert/strict';
import rutaAdmin from '../../middleware/rutaAdmin.js';
import rutaSuperadmin from '../../middleware/rutaSuperadmin.js';
import { eliminarRegistroClinico } from '../../helpers/eliminarRegistroClinico.js';

for (const rol of ['admin','superadmin','paciente','medico',undefined]) {
  test(`Permisos de ${rol}`, () => {
    const req = { usuario: rol ? { rol } : undefined };
    let acceso = false, codigo, redirect;
    const res = { status(n) { codigo=n; return this; }, send(){}, redirect(url){redirect=url;} };
    rutaAdmin(req,res,()=>{acceso=true;});
    assert.equal(acceso,['admin','superadmin'].includes(rol));
    if (!acceso) assert.equal(redirect,'/login');
    acceso=false;
    rutaSuperadmin(req,res,()=>{acceso=true;});
    assert.equal(acceso,rol==='superadmin');
    if (!acceso) assert.equal(codigo,403);
  });
}
function escenario({ existe=true, relaciones=[], errorAuditoria=false }={}) {
  const eventos=[];
  const transaction={LOCK:{UPDATE:'UPDATE'}};
  const registro={paciente_id:8, async destroy(o){assert.equal(o.transaction,transaction);eventos.push('destroy');}};
  const modelo = tipo => ({async findByPk(id,o){assert.equal(o.lock,'UPDATE');eventos.push(tipo);return existe?registro:null;}});
  const db={async transaction(cb){try {const r=await cb(transaction);eventos.push('commit');return r;}catch(e){eventos.push('rollback');throw e;}},async query(sql,o){assert.equal(o.transaction,transaction);if(sql.includes('pg_constraint')){eventos.push('fk');return [relaciones];}eventos.push('auditoria');assert.equal(o.replacements.actorId,1);if(errorAuditoria)throw new Error('auditoria');return [];}};
  return {eventos, ejecutar:tipo=>eliminarRegistroClinico({db,Cita:modelo('cita'),HistoriaClinica:modelo('historia')},tipo,'123',1)};
}
for(const tipo of ['cita','historia']) test(`Borrado individual y auditoría: ${tipo}`,async()=>{const e=escenario();assert.deepEqual(await e.ejecutar(tipo),{estado:'eliminado',pacienteId:8});assert.deepEqual(e.eventos,[tipo,'fk','destroy','auditoria','commit']);});
test('No existe: no borra ni audita',async()=>{const e=escenario({existe:false});assert.equal((await e.ejecutar('cita')).estado,'no_encontrado');assert.deepEqual(e.eventos,['cita','commit']);});
test('FK desconocida: no borra ni audita',async()=>{const e=escenario({relaciones:[{conname:'otra_fk'}]});assert.equal((await e.ejecutar('cita')).estado,'relacion');assert.deepEqual(e.eventos,['cita','fk','commit']);});
test('Fallo de auditoría: rollback',async()=>{const e=escenario({errorAuditoria:true});await assert.rejects(e.ejecutar('historia'));assert.deepEqual(e.eventos,['historia','fk','destroy','auditoria','rollback']);});
