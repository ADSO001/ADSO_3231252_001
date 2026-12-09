import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const code = readFileSync(new URL('../public/js/mapa-consultorio.js',import.meta.url),'utf8');
function setup(){
  class Element {
    constructor(){this.listeners={};this.value='';this.children=[];this.hidden=true;this.attributes={};}
    addEventListener(k,f){(this.listeners[k]??=[]).push(f);}
    emit(k,e={}){for(const f of this.listeners[k]??[])f({target:this,...e});}
    replaceChildren(){this.children=[];}
    appendChild(c){this.children.push(c);}
    setAttribute(k,v){this.attributes[k]=v;}
    removeAttribute(k){delete this.attributes[k];}
    insertAdjacentElement(_,node){this.skeleton=node;}
    focus(){}
  }
  const elements = Object.fromEntries(['[name=latitud_consultorio]','[name=longitud_consultorio]','[data-map-canvas]','[data-map-status]','[data-map-results]','[data-map-search-status]','[data-map-center]','[data-map-clear]','[data-map-city]'].map(k=>[k,new Element()]));
  const address=new Element(), link=new Element();
  const map={setView(p,z){this.p=p;this.z=z;return this;},on(k,f){this[k]=f;},removeLayer(){},getCenter(){return this.p;}};
  const L={map:()=>map,tileLayer:()=>({addTo(){}}),latLng:p=>({wrap:()=>({lat:p[0],lng:p[1]})}),marker:()=>({addTo(){return this;},on(){},setLatLng(){}})};
  const requests=[], timers=new Map();let seq=0;
  const document={querySelectorAll:k=>k==='[data-map-picker]'?[{dataset:{addressId:'address'},querySelector:k=>elements[k]}]:[],getElementById:()=>address,querySelector:()=>link,createElement:()=>new Element()};
  runInNewContext(code,{document,L,window:{L,location:{origin:"http://localhost:3000"}},URL,URLSearchParams,AbortController,encodeURIComponent,setTimeout:(f,ms)=>{timers.set(++seq,{f,ms});return seq;},clearTimeout:id=>timers.delete(id),fetch:(url,options)=>new Promise(resolve=>requests.push({url,options,resolve}))});
  const type=value=>{address.value=value;address.emit('input');};
  const advance=(ms=750)=>{for(const [id,t] of [...timers])if(t.ms===ms){timers.delete(id);t.f();}};
  const finish=async(i,features,ok=true)=>{requests[i].resolve({ok,json:async()=>({features})});await new Promise(r=>setImmediate(r));};
  return {elements,address,map,link,requests,type,advance,finish};
}
const feature={geometry:{coordinates:[-75.69,4.81]},properties:{street:'Calle 15',city:'Pereira',housenumber:'20'}};
test('automatically searches after typing pauses and ignores short text',async()=>{const s=setup();s.type('Ca');s.advance();assert.equal(s.requests.length,0);s.type('Calle 1');s.type('Calle 15 Pereira');assert.equal(s.requests.length,0);s.advance();assert.equal(s.requests.length,1);assert.equal(s.requests[0].url.searchParams.get('q'),'Calle 15 Pereira');await s.finish(0,[feature]);assert.equal(s.elements['[data-map-results]'].children.length,1);assert.equal(s.map.z,12);assert.equal(s.elements['[name=latitud_consultorio]'].value,'');s.elements['[data-map-results]'].children[0].emit('click');assert.equal(s.elements['[name=latitud_consultorio]'].value,'4.810000');assert.equal(s.elements['[name=longitud_consultorio]'].value,'-75.690000');assert.equal(s.address.value,'Calle 15 20, Pereira');});
test('stale responses cannot overwrite newer input or manual point',async()=>{const s=setup();s.type('Calle 15 Pereira');s.advance();s.type('Calle 20 Pereira');assert.equal(s.requests[0].options.signal.aborted,true);s.advance();await s.finish(0,[feature]);assert.equal(s.elements['[data-map-results]'].children.length,0);s.map.click({latlng:[4.82,-75.70]});await s.finish(1,[feature]);assert.equal(s.elements['[name=latitud_consultorio]'].value,'4.820000');assert.equal(s.elements['[data-map-results]'].hidden,true);});
test('empty and failed results retain manual map use',async()=>{const s=setup();s.type('Calle desconocida');s.advance();await s.finish(0,[]);assert.match(s.elements['[data-map-search-status]'].textContent,/^No se encontró la dirección\.$/);s.type('Otra direccion');s.advance();await s.finish(1,[],false);assert.match(s.elements['[data-map-search-status]'].textContent,/^No se pudo buscar la dirección\.$/);s.map.click({latlng:[4,-75]});assert.equal(s.elements['[name=latitud_consultorio]'].value,'4.000000');});

test('place names are searched automatically with short labels and city context',async()=>{const s=setup();const city=s.elements['[data-map-city]'];city.value='4.8143,-75.6946';city.selectedOptions=[{textContent:'Pereira'}];city.emit('change');s.type('Parque el Jardin');s.advance();const url=s.requests[0].url;assert.equal(url.searchParams.get('q'),'Parque el Jardin');assert.equal(url.searchParams.get('ciudad'),'Pereira');await s.finish(0,[{geometry:{coordinates:[-75.69,4.81]},properties:{name:'Parque El Jardín',district:'El Jardín',city:'Pereira',state:'Risaralda',country:'Colombia',countrycode:'CO'}}]);assert.equal(s.elements['[data-map-results]'].children[0].textContent,'Parque El Jardín · Pereira, Risaralda');assert.equal(s.elements['[data-map-search-status]'].textContent,'');assert.equal(s.elements['[name=latitud_consultorio]'].value,'');});
test('restricted city selector centers map and limits address search in Dosquebradas',async()=>{
  const s=setup();
  const template=readFileSync(new URL('../views/layout/includes/mapa-selector.pug',import.meta.url),'utf8');
  const match=template.match(/option\(value="([\d.,-]+)"\) Dosquebradas\s*$/m);
  assert.ok(match);
  const city=s.elements['[data-map-city]'];
  city.value=match[1];city.selectedOptions=[{textContent:'Dosquebradas'}];city.emit('change');
  assert.equal(s.map.z,13);
  assert.equal(s.map.p.join(','),match[1]);
  s.type('Jardin 2 etapa');s.advance();
  assert.equal(s.requests[0].url.searchParams.get('q'),'Jardin 2 etapa');
  assert.equal(s.requests[0].url.searchParams.get('ciudad'),'Dosquebradas');
  await s.finish(0,[{geometry:{coordinates:[-75.67,4.84]},properties:{name:'Lugar de prueba',city:'Dosquebradas',countrycode:'CO'}}]);
  assert.equal(s.elements['[data-map-results]'].children.length,1);
  city.value='';city.selectedOptions=[{textContent:'Pereira y Dosquebradas'}];city.emit('change');s.advance();
  assert.equal(s.map.z,12);
  assert.equal(s.requests[1].url.searchParams.get('q'),'Jardin 2 etapa');
  assert.equal(s.requests[1].url.searchParams.get('ciudad'),'');
  await s.finish(1,[]);
});


test('selecting a named place completes the input and keeps the exact map point without a new search',async()=>{
  const s=setup();
  s.type('cditi');s.advance();
  await s.finish(0,[{geometry:{coordinates:[-75.67,4.84]},properties:{name:'SENA Centro de Diseño e Innovación Tecnológica Industrial (CDITI)',street:'Calle 9',city:'Dosquebradas',state:'Risaralda',countrycode:'CO'}}]);
  s.elements['[data-map-results]'].children[0].emit('click');
  assert.equal(s.address.value,'SENA Centro de Diseño e Innovación Tecnológica Industrial (CDITI), Calle 9, Dosquebradas, Risaralda');
  assert.equal(s.elements['[name=latitud_consultorio]'].value,'4.840000');
  assert.equal(s.elements['[name=longitud_consultorio]'].value,'-75.670000');
  assert.equal(s.map.z,17);
  assert.equal(s.elements['[data-map-results]'].hidden,true);
  assert.equal(s.link.href,'https://www.google.com/maps/search/?api=1&query=4.84%2C-75.67');
  s.advance();assert.equal(s.requests.length,1);
  s.type('Otro lugar');assert.equal(s.elements['[name=latitud_consultorio]'].value,'');s.advance();assert.equal(s.requests.length,2);
  await s.finish(1,[]);
});
test('completed address respects the input length limit',async()=>{
  const s=setup();s.address.maxLength=255;s.type('Lugar largo');s.advance();
  await s.finish(0,[{geometry:{coordinates:[-75.67,4.84]},properties:{name:'A'.repeat(280),city:'Dosquebradas',countrycode:'CO'}}]);
  s.elements['[data-map-results]'].children[0].emit('click');
  assert.equal(s.address.value.length,255);
  assert.equal(s.elements['[name=latitud_consultorio]'].value,'4.840000');
});


test('only Pereira and Dosquebradas are offered and coverage notice is visible',()=>{
  const template=readFileSync(new URL('../views/layout/includes/mapa-selector.pug',import.meta.url),'utf8');
  assert.deepEqual([...template.matchAll(/option\(value="[^"]*"\) (.+)/g)].map(m=>m[1]),['Pereira y Dosquebradas','Pereira','Dosquebradas']);
  assert.match(template,/No disponible en otras ciudades o departamentos/);
});
test('search results outside the two municipalities are rejected',async()=>{
  const s=setup();s.type('Lugar de prueba');s.advance();
  const lugar=(city,state)=>({geometry:{coordinates:[-75.67,4.84]},properties:{name:'Lugar '+city,city,state,countrycode:'CO'}});
  await s.finish(0,[lugar('Pereira','Risaralda'),lugar('Dosquebradas','Risaralda'),lugar('Santa Rosa de Cabal','Risaralda'),lugar('Armenia','Quindío'),lugar('Pereira','Otro departamento')]);
  assert.equal(s.elements['[data-map-results]'].children.length,2);
  assert.match(s.elements['[data-map-results]'].children[0].textContent,/Pereira/);
  assert.match(s.elements['[data-map-results]'].children[1].textContent,/Dosquebradas/);
});
test('a selected city excludes results from the other municipality',async()=>{
  const s=setup();const city=s.elements['[data-map-city]'];city.value='4.8417,-75.6701';city.selectedOptions=[{textContent:'Dosquebradas'}];city.emit('change');
  s.type('Calle 15');s.advance();await s.finish(0,[feature]);
  assert.equal(s.elements['[data-map-results]'].children.length,0);
  assert.equal(s.elements['[data-map-search-status]'].textContent,'No se encontró la dirección.');
});

test('skeleton reflects real pending address search and clears on result or cancellation',async()=>{
  const s=setup(), results=s.elements['[data-map-results]'];
  s.type('Calle 15 Pereira'); s.advance();
  assert.equal(results.attributes['aria-busy'],'true'); assert.equal(results.skeleton.hidden,true);
  s.advance(180); assert.equal(results.skeleton.hidden,false);
  await s.finish(0,[feature]); assert.equal(results.skeleton.hidden,true); assert.equal(results.attributes['aria-busy'],undefined);
  s.type('Otro lugar'); s.advance(); s.advance(180); assert.equal(results.skeleton.hidden,false);
  s.type('Ca'); assert.equal(results.skeleton.hidden,true); assert.equal(s.requests[1].options.signal.aborted,true);
  await s.finish(1,[feature]); assert.equal(results.skeleton.hidden,true);
});


test('hung network request cannot leave skeleton pending even when abort is ignored',async()=>{
  const s=setup(), results=s.elements['[data-map-results]'];
  s.type('jardin ii'); s.advance(); s.advance(180); assert.equal(results.skeleton.hidden,false);
  s.advance(12000); await new Promise(r=>setImmediate(r));
  assert.equal(results.skeleton.hidden,true); assert.equal(results.attributes['aria-busy'],undefined);
  assert.equal(s.elements['[data-map-search-status]'].textContent,'No se pudo buscar la dirección.');
  assert.equal(s.requests[0].options.signal.aborted,true);
  await s.finish(0,[feature]); assert.equal(results.children.length,0);
});
test('browser uses only same-origin API and never needs an external key',async()=>{
  const s=setup();s.type('jardin ii');s.advance();
  const {url,options}=s.requests[0];
  assert.equal(url.origin,'http://localhost:3000');assert.equal(url.pathname,'/api/ubicaciones/buscar');
  assert.equal(url.searchParams.get('q'),'jardin ii');assert.equal(url.searchParams.has('apiKey'),false);
  assert.equal(options.credentials,'same-origin');await s.finish(0,[feature]);
});
