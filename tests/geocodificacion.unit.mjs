import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crearBuscador,validarBusqueda,variantes} from '../helpers/busquedaDirecciones.js';
const f=(city='Pereira',extra={})=>({geometry:{type:'Point',coordinates:[-75.69,4.81]},properties:{name:'Jardín II etapa',city,state:'Risaralda',countrycode:'co',...extra}});
function setup(respuestas, key='test-key'){
  const llamadas=[],logs=[];
  const buscar=crearBuscador({clave:()=>key,logger:{warn:m=>logs.push(m)},fetcher:async (url)=>{
    llamadas.push(url);const r=respuestas.shift();if(r instanceof Error)throw r;
    return {ok:!r?.status,status:r?.status,json:async()=>({features:r})};
  }});return {buscar,llamadas,logs};
}
test('Geoapify autocomplete uses regional filter, city bias and private key',async()=>{
  const s=setup([[f(),f('Dosquebradas'),f('Armenia')]]);const r=await s.buscar('Jardín II','Pereira');
  assert.equal(r.provider,'Geoapify');assert.equal(r.features.length,1);const url=s.llamadas[0];
  assert.equal(url.hostname,'api.geoapify.com');assert.equal(url.pathname,'/v1/geocode/autocomplete');
  assert.equal(url.searchParams.get('text'),'Jardín II, pereira, Risaralda');assert.match(url.searchParams.get('filter'),/^rect:/);assert.equal(url.searchParams.get('apiKey'),'test-key');assert.equal(url.searchParams.get('bias'),'proximity:-75.6946,4.8143');
  assert.ok(!JSON.stringify(r).includes('test-key'));
});
test('Roman and Arabic stage variants are tried on empty results',async()=>{
 const s=setup([[],[f()]]);const r=await s.buscar('jardin ii');assert.equal(r.features.length,1);assert.equal(s.llamadas[1].searchParams.get('text'),'jardin 2 etapa');
 assert.ok(variantes('Jardin 2 etapa').includes('Jardin II etapa'));assert.ok(variantes('Parque el Jardin').includes('Jardin'));
});
test('Photon takes over on quota or provider errors without leaking key',async()=>{
 const s=setup([{status:429},[f()]]);const r=await s.buscar('Jardin');assert.equal(r.provider,'Photon');assert.equal(s.llamadas[1].hostname,'photon.komoot.io');assert.equal(s.llamadas[1].searchParams.has('apiKey'),false);assert.deepEqual(s.logs,['[Geocodificación] Geoapify: HTTP 429']);
});
test('Photon takes over on missing key',async()=>{const s=setup([[f()]],'');assert.equal((await s.buscar('Jardin')).provider,'Photon');assert.equal(s.llamadas.length,1);});
test('fallback on empty Geoapify results and normalize municipality field',async()=>{const s=setup([[],[f('',{county:'Municipio de Dosquebradas',state:'Departamento de Risaralda'})]]);const r=await s.buscar('CDITI','Dosquebradas');assert.equal(r.features[0].properties.city,'Dosquebradas');});
test('reject invalid query and locations outside coverage',async()=>{const s=setup([[f('Santa Rosa de Cabal'),f('Pereira',{countrycode:'us'})],[]]);assert.equal((await s.buscar('Lugar')).features.length,0);assert.equal(validarBusqueda('Lugar','Bogotá'),null);assert.equal(validarBusqueda(['a','b']),null);});
test('cache and in-flight dedup avoid repeated requests',async()=>{const s=setup([[f()]]);await Promise.all([s.buscar('Jardin'),s.buscar('Jardin')]);await s.buscar('Jardin');assert.equal(s.llamadas.length,1);});
test('failure on both providers gives a service error, not false empty result',async()=>{const s=setup([new Error('secret url test-key'),{status:503}]);await assert.rejects(s.buscar('Jardin'),/Servicio de búsqueda no disponible/);assert.ok(!s.logs.join(' ').includes('test-key'));});
