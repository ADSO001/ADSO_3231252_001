// Proveedores de geocodificación. Solo el servidor conoce la clave de Geoapify.
const BBOX = '-76.3,4.55,-75.35,5.02';
const CENTROS = { pereira: [4.8143,-75.6946], dosquebradas: [4.8417,-75.6701] };
const normalizar = texto => String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const municipioDe = p => [p.city,p.county,p.municipality,p.town,p.village,...(['city','town','municipality'].includes(p.type || p.result_type) ? [p.name] : [])]
  .map(v => normalizar(v).replace(/^municipio de /,'')).find(v=>Object.hasOwn(CENTROS,v));
const dentro = (f,ciudad) => {
  const p = f?.properties || {}; const [lon,lat] = f?.geometry?.coordinates || [];
  const m = municipioDe(p);
  return Number.isFinite(lat) && Number.isFinite(lon) && lat>=4.55 && lat<=5.02 && lon>=-76.3 && lon<=-75.35 &&
    (!p.countrycode || normalizar(p.countrycode)==='co') && (!p.state || normalizar(p.state).replace(/^departamento de /,'')==='risaralda') &&
    Boolean(m) && (!ciudad || m===ciudad);
};
export function validarBusqueda(q, ciudad='') {
  if(typeof q!=='string' || typeof ciudad!=='string') return null;
  q=q.trim().replace(/\s+/g,' '); ciudad=normalizar(ciudad);
  if(q.length<3 || q.length>160 || (ciudad && !Object.hasOwn(CENTROS,ciudad))) return null;
  return {q,ciudad};
}
export function variantes(q) {
  const etapas=[['1','i','primera'],['2','ii','segunda'],['3','iii','tercera'],['4','iv','cuarta'],['5','v','quinta']];
  const m=q.match(/^(.+?)\s+(?:etapa\s+)?(1|2|3|4|5|i{1,3}|iv|v|primera|segunda|tercera|cuarta|quinta)(?:\s+etapa)?$/i);
  const lista=[q];
  if(m){const f=etapas.find(e=>e.includes(m[2].toLowerCase())); if(f) lista.push(`${m[1]} ${f[0]} etapa`,`${m[1]} ${f[1].toUpperCase()} etapa`,m[1]);}
  const simple=q.replace(/^(?:parque|barrio|urbanizaci[oó]n|conjunto(?: residencial)?|sector|residencial|edificio)\s+(?:(?:el|la|los|las)\s+)?/i,'');
  if(simple!==q) lista.push(simple);
  return [...new Set(lista.filter(v=>v.length>=3))];
}
function convertir(f){
  const p=f.properties || {}; const municipio=municipioDe(p);
  return {geometry:f.geometry,properties:{name:p.name || '',street:p.street,housenumber:p.housenumber,city:municipio ? municipio[0].toUpperCase()+municipio.slice(1):p.city,county:p.county,state:p.state?.replace(/^Departamento de /i,''),countrycode:p.countrycode,district:p.district || p.suburb,locality:p.locality || p.neighbourhood,type:p.type || p.result_type}};
}
export function crearBuscador({fetcher=globalThis.fetch, clave=()=>process.env.GEOAPIFY_API_KEY?.trim(), ahora=Date.now, logger=console}={}) {
  const cache=new Map(), pendientes=new Map();
  let creditos=0,dia='',ultimas=[],ultimoPhoton=-Infinity;
  const pedir=async(url,proveedor,ms)=>{
    const t=ahora(); const d=new Date(t).toISOString().slice(0,10);
    if(d!==dia){dia=d;creditos=0;}
    if(proveedor==='Geoapify'){
      ultimas=ultimas.filter(x=>t-x<1000);
      if(creditos>=3000 || ultimas.length>=5) throw new Error('límite local');
      creditos++;ultimas.push(t);
    }else{
      // Evitar ráfagas contra el servicio público de demostración.
      if(t-ultimoPhoton<1000) throw new Error('límite local'); ultimoPhoton=t;
    }
    const signal=AbortSignal.timeout(ms);
    const res=await fetcher(url,{signal,headers:{Accept:'application/json'}});
    if(!res.ok) throw new Error(`HTTP ${res.status}`);
    const data=await res.json();
    if(!Array.isArray(data?.features)) throw new Error('respuesta inválida');
    return data.features;
  };
  const ejecutar=async(q,ciudad)=>{
    const key=clave(); const foco=CENTROS[ciudad] || [4.829,-75.683];
    const formas=variantes(q);
    const contextualizar=texto=>ciudad && !normalizar(texto).includes(ciudad) ? `${texto}, ${ciudad}, Risaralda` : texto;
    let respuestaValida=false, huboError=false;
    const consultar=async(proveedor,texto)=>{
      const geo=proveedor==='Geoapify';
      const url=new URL(geo?'https://api.geoapify.com/v1/geocode/autocomplete':'https://photon.komoot.io/api/');
      const params=geo?{text:contextualizar(texto),lang:'es',limit:'15',filter:`rect:${BBOX}`,bias:`proximity:${foco[1]},${foco[0]}`,apiKey:key,format:'geojson'}:{q:contextualizar(texto),limit:'15',bbox:BBOX,lang:'es',lat:String(foco[0]),lon:String(foco[1])};
      url.search=new URLSearchParams(params).toString();
      try {
        const features=await pedir(url,proveedor,geo?3000:3000);
        respuestaValida=true;
        return features.filter(f=>dentro(f,ciudad)).map(convertir);
      }catch(error){
        huboError=true;
        // Nunca imprimir la URL, la clave ni la dirección consultada.
        logger.warn(`[Geocodificación] ${proveedor}: ${/^HTTP \d+$|^límite local$|^respuesta inválida$/.test(error?.message) ? error.message : 'conexión o tiempo agotado'}`);
        return null;
      }
    };
    if(key){
      for(const texto of formas.slice(0,2)){
        const features=await consultar('Geoapify',texto);
        if(features?.length) return {features,provider:'Geoapify'};
        if(features===null) break;
      }
    }
    const respaldo=await consultar('Photon',q);
    if(respaldo?.length) return {features:respaldo,provider:'Photon'};
    if(!respuestaValida || huboError) throw new Error('Servicio de búsqueda no disponible');
    return {features:[],provider:key?'Geoapify':'Photon'};
  };
  return async(q,ciudad='')=>{
    const entrada=validarBusqueda(q,ciudad); if(!entrada) throw new TypeError('Consulta inválida');
    const id=JSON.stringify([entrada.q.toLowerCase(),entrada.ciudad]);
    const guardado=cache.get(id); if(guardado && guardado.expira>ahora()) return guardado.data;
    if(pendientes.has(id)) return pendientes.get(id);
    if(pendientes.size>=15) throw new Error('Servicio ocupado');
    const tarea=ejecutar(entrada.q,entrada.ciudad).then(data=>{
      if(cache.size>=500) cache.delete(cache.keys().next().value);
      cache.set(id,{data,expira:ahora()+(data.features.length?600000:30000)});return data;
    }).finally(()=>pendientes.delete(id));
    pendientes.set(id,tarea); return tarea;
  };
}
