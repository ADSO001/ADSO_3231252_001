import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarUbicacionConsultorio } from '../../helpers/ubicacionConsultorio.js';
import { validarContacto } from '../../helpers/estadoCuenta.js';
const datos = {telefono:'3001234567', direccion:'Dirección de residencia', direccion_consultorio:'Consultorio', latitud_consultorio:'4.8143123', longitud_consultorio:'-75.6946123'};
test('guarda las coordenadas seleccionadas con seis decimales', () => {
  assert.deepEqual(validarUbicacionConsultorio(datos), {valores:{latitud_consultorio:4.814312,longitud_consultorio:-75.694612},error:null});
});
test('permite conservar las direcciones antiguas sin coordenadas', () => {
  assert.deepEqual(validarUbicacionConsultorio({}), {valores:{latitud_consultorio:null,longitud_consultorio:null},error:null});
  const {valores,errores}=validarContacto({telefono:datos.telefono,direccion:datos.direccion,direccion_consultorio:datos.direccion_consultorio},'medico');
  assert.equal(errores.length,0); assert.equal(Object.hasOwn(valores,'latitud_consultorio'),false);
});
test('rechaza coordenadas parciales, inválidas o fuera de rango', () => {
  for (const caso of [{latitud_consultorio:'4'},{latitud_consultorio:'NaN',longitud_consultorio:'0'},{latitud_consultorio:'0',longitud_consultorio:'181'},{latitud_consultorio:['4'],longitud_consultorio:'0'},{latitud_consultorio:'90',longitud_consultorio:'0'}]) assert.ok(validarUbicacionConsultorio(caso).error);
});
test('permite editar o retirar el punto desde el perfil médico', () => {
  const {valores,errores}=validarContacto(datos,'medico');
  assert.equal(errores.length,0);assert.equal(valores.latitud_consultorio,4.814312);
  const quitar=validarContacto({...datos,latitud_consultorio:'',longitud_consultorio:''},'medico');
  assert.equal(quitar.errores.length,0);assert.equal(quitar.valores.latitud_consultorio,null);
});
test('un paciente no puede guardar coordenadas del consultorio por su perfil', () => {
  const {valores,errores}=validarContacto({...datos,telefono_emergencia:'3101234567'},'paciente');
  assert.equal(errores.length,0);assert.equal(Object.hasOwn(valores,'latitud_consultorio'),false);
});
