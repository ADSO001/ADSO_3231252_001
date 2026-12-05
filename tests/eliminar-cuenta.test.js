import { eliminarCuenta } from '../helpers/eliminarCuenta.js';
function escenario(rol='paciente', falla=false) {
 let usuario={id:7,rol,nombre:'Ejemplo',apellido:'Prueba',password:'secreto'};
 const citas=[{paciente_id:7,medico_id:8,estado:'confirmada'}], historias=[{paciente_id:7,medico_id:8,descripcion:'Conservar'}];
 const Op={in:Symbol('in')};
 const coincide=(fila,where)=>Object.entries(where).every(([k,v])=>typeof v==='object'?v[Op.in].includes(fila[k]):fila[k]===v);
 const modelo=filas=>({update:async (val,{where})=>filas.filter(f=>coincide(f,where)).forEach(f=>Object.assign(f,val)),count:async({where})=>filas.filter(f=>coincide(f,where)).length});
 const db={transaction:async fn=>fn({LOCK:{UPDATE:'UPDATE'}})};
 const Usuario={findByPk:async()=>usuario,destroy:async()=>{if(falla)return 0;usuario=null;return 1;}};
 return {ejecutar:()=>eliminarCuenta({db,Usuario,Cita:modelo(citas),HistoriaClinica:modelo(historias),Op},7),usuario:()=>usuario,citas,historias};
}
test('borra cuenta y conserva historia y cita sin credenciales',async()=>{const e=escenario();expect(await e.ejecutar()).toBe('eliminada');expect(e.usuario()).toBeNull();expect(e.historias[0].descripcion).toBe('Conservar');expect(e.historias[0].paciente_id).toBeNull();expect(e.historias[0].paciente_archivado.nombre).toBe('Ejemplo');expect(e.historias[0].paciente_archivado.password).toBeUndefined();expect(e.citas[0].estado).toBe('cancelada');});
test('protege al administrador',async()=>{const e=escenario('admin');expect(await e.ejecutar()).toBe('no_disponible');});
test('no confirma borrado fallido',async()=>{await expect(escenario('paciente',true).ejecutar()).rejects.toThrow();});
