(() => {
  'use strict';
  const centroCobertura = [4.829,-75.683];
  const municipiosCobertura = new Set(['pereira','dosquebradas']);
  // Área amplia para consultar ambas ciudades; los resultados se filtran por municipio.
  const bboxCobertura = '-76.3,4.55,-75.35,5.02';
  const coordenadas = (a,b) => {
    if (a == null || b == null || String(a).trim() === '' || String(b).trim() === '') return null;
    const lat = Number(a), lng = Number(b);
    return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 85.05112878 && Math.abs(lng) <= 180 ? [lat,lng] : null;
  };
  const crearMapa = (canvas, punto, zoom) => {
    const map = L.map(canvas, {scrollWheelZoom:false, maxZoom:19}).setView(punto,zoom);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom:19, attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => map.invalidateSize({pan:false})).observe(canvas);
    return map;
  };
  document.querySelectorAll('[data-map-picker]').forEach(box => {
    const lat = box.querySelector('[name=latitud_consultorio]'), lng = box.querySelector('[name=longitud_consultorio]');
    const canvas = box.querySelector('[data-map-canvas]'), status = box.querySelector('[data-map-status]');
    const address = document.getElementById(box.dataset.addressId);
    const link = document.querySelector('[data-map-external]');
    const actual = () => coordenadas(lat.value,lng.value);
    const actualizarLink = () => { if (link) { const q = actual()?.join(',') || address?.value.trim(); link.href = q ? 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q) : 'https://www.google.com/maps'; } };
    let map, marker;
    const limpiar = () => {lat.value = ''; lng.value = ''; if(marker && map){map.removeLayer(marker);marker=null;} status.textContent = ''; actualizarLink();};
    address?.addEventListener('input', limpiar);
    actualizarLink();
    if (!window.L) { status.textContent='Mapa no disponible.'; box.querySelectorAll('button,select').forEach(e => e.disabled=true); return; }
    const inicial = actual();
    try { map = crearMapa(canvas,inicial || centroCobertura,inicial ? 17 : 12); } catch { status.textContent='No se pudo iniciar el mapa.'; return; }
    const seleccionar = (punto) => {
      const ubic = L.latLng(punto).wrap();
      const pair = coordenadas(ubic.lat,ubic.lng);
      if (!pair) return;
      lat.value = pair[0].toFixed(6); lng.value = pair[1].toFixed(6);
      if (!marker) {
        marker = L.marker(pair,{draggable:true,title:'Ubicación del consultorio',autoPan:true}).addTo(map);
        marker.on('dragend', () => { cancelarBusqueda(); seleccionar(marker.getLatLng()); });
      } else marker.setLatLng(pair);
      status.textContent = 'Ubicación seleccionada.';
      actualizarLink();
    };
    if(inicial) seleccionar(inicial); else limpiar();
    const resultados = box.querySelector('[data-map-results]');
    const estadoBusqueda = box.querySelector('[data-map-search-status]');
    let espera, solicitud, revision = 0, ciudad = '', foco = centroCobertura;
    const cache = new Map();
    const normalizar = (texto) => String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    const cancelarBusqueda = () => {
      revision++;
      clearTimeout(espera);
      solicitud?.abort();
      resultados.replaceChildren();
      resultados.hidden = true;
      estadoBusqueda.textContent = '';
    };
    const variantes = (texto) => {
      const lista = [texto];
      const etapas = [['1','i','primera'],['2','ii','segunda'],['3','iii','tercera'],['4','iv','cuarta'],['5','v','quinta']];
      const etapa = /\b(?:etapa\s*(1|2|3|4|5|i{1,3}|iv|v|primera|segunda|tercera|cuarta|quinta)|(1|2|3|4|5|i{1,3}|iv|v|primera|segunda|tercera|cuarta|quinta)\s*(?:de\s+)?etapa)\b/i;
      const match = texto.match(etapa);
      if (match) {
        const formas = etapas.find(e => e.includes((match[1] || match[2]).toLowerCase()));
        if (formas) {
          const nombre = texto.replace(etapa,' ').replace(/\s+/g,' ').trim();
          lista.push(`${nombre} etapa ${formas[0]}`, `${nombre} ${formas[1].toUpperCase()} etapa`, `${nombre} ${formas[2]} etapa`, nombre);
        }
      }
      // Los nombres propios pueden estar indexados con o sin el tipo de lugar.
      const sinTipo = texto.replace(/^(?:parque|barrio|urbanizaci[oó]n|conjunto(?: residencial)?|sector|residencial|edificio)\s+(?:(?:el|la|los|las)\s+)?/i,'').trim();
      if (sinTipo !== texto) lista.push(sinTipo);
      const sinUnidad = texto.replace(/[,\s]+(?:consultorio|oficina|apartamento|apto|piso|torre|bloque|local)\s+[^,]+/gi,'').replace(/\s+/g,' ').trim();
      if (sinUnidad !== texto) lista.push(sinUnidad);
      const sinTildes = texto.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
      if (sinTildes !== texto) lista.push(sinTildes);
      const vistos = new Set();
      return lista.filter(v => { const k = v.toLowerCase(); if(v.length < 3 || vistos.has(k)) return false; vistos.add(k); return true; }).slice(0,5);
    };
    const opcionesDe = (features) => {
      const vistos = new Set();
      return features.flatMap(feature => {
        const [x,y] = feature.geometry?.coordinates || [];
        const punto = coordenadas(y,x);
        const p = feature.properties || {};
        if (!punto || (p.countrycode && p.countrycode.toUpperCase() !== 'CO')) return [];
        if (p.state && normalizar(p.state) !== 'risaralda') return [];
        const municipio = [p.city,p.county,...(['city','town','municipality'].includes(p.type) ? [p.name] : [])]
          .map(normalizar).find(v=>municipiosCobertura.has(v));
        if (!municipio || (ciudad && municipio !== normalizar(ciudad))) return [];
        const via = [p.street,p.housenumber].filter(Boolean).join(' ');
        const nombre = p.name || via || p.district || p.locality || p.city || p.county;
        if (!nombre) return [];
        const zona = [...new Map([p.city || p.county,p.state].filter(Boolean).filter(v=>normalizar(v)!==normalizar(nombre)).map(v=>[normalizar(v),v])).values()].join(', ');
        const etiqueta = zona ? `${nombre} · ${zona}` : nombre;
        const clave = `${normalizar(etiqueta)}:${punto.map(n=>n.toFixed(4)).join(',')}`;
        if (vistos.has(clave)) return [];
        vistos.add(clave);
        // Completar con el nombre del lugar, la vía y su ubicación administrativa.
        const partesDireccion = [...new Map([nombre,via,p.district || p.locality,p.city || p.county,p.state]
          .filter(Boolean).map(v=>[normalizar(v),v])).values()];
        const direccion = partesDireccion.join(', ');
        return [{punto,etiqueta,direccion}];
      });
    };
    const mostrarResultados = (opciones) => {
      resultados.replaceChildren();
      if (!opciones.length) {
        resultados.hidden = true;
        estadoBusqueda.textContent = 'No se encontró la dirección.';
        return;
      }
      estadoBusqueda.textContent = '';
      opciones.slice(0,5).forEach(({punto,etiqueta,direccion}) => {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'sig-map-result';
        boton.textContent = etiqueta;
        boton.addEventListener('click', () => {
          cancelarBusqueda();
          // Asignar directamente: no disparar input, que borraría el marcador y reiniciaría la búsqueda.
          const maximo = address.maxLength > 0 ? address.maxLength : 255;
          address.value = direccion.slice(0,maximo);
          map.setView(punto,17);
          seleccionar(punto);
          address.focus();
        });
        resultados.appendChild(boton);
      });
      resultados.hidden = false;
    };
    const buscar = async (texto, turno) => {
      if (turno !== revision) return;
      const clave = JSON.stringify([texto.toLowerCase(),ciudad,foco?.map(n=>Number(n).toFixed(2))]);
      if (cache.has(clave)) { mostrarResultados(cache.get(clave)); return; }
      const controller = new AbortController();
      solicitud = controller;
      const timeout = setTimeout(() => controller.abort(), 16000);
      try {
        let opciones = [];
        const consultas = variantes(texto);
        for (const consulta of consultas) {
          if (turno !== revision) return;
          if (controller.signal.aborted) throw new Error('Búsqueda cancelada');
          const url = new URL('https://photon.komoot.io/api/');
          // Limitar la búsqueda a la región y filtrar las coincidencias por municipio.
          const q = ciudad && !normalizar(consulta).includes(normalizar(ciudad)) ? `${consulta}, ${ciudad}` : consulta;
          const params = {q,limit:'10',bbox:bboxCobertura};
          if (foco) Object.assign(params,{lat:String(foco[0]),lon:String(foco[1]),zoom:'12',location_bias_scale:'0.2'});
          url.search = new URLSearchParams(params).toString();
          const res = await fetch(url, {signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
          if (!res.ok) throw new Error('HTTP '+res.status);
          const data = await res.json();
          if (turno !== revision) return;
          if (controller.signal.aborted) throw new Error('Búsqueda cancelada');
          opciones = opcionesDe(Array.isArray(data.features) ? data.features : []);
          if (opciones.length) break;
        }
        if (turno !== revision) return;
        if (cache.size >= 30) cache.delete(cache.keys().next().value);
        if (opciones.length) cache.set(clave,opciones);
        mostrarResultados(opciones);
      } catch {
        if (turno === revision) estadoBusqueda.textContent = 'No se pudo buscar la dirección.';
      } finally {
        clearTimeout(timeout);
        if (solicitud === controller) solicitud = null;
      }
    };
    const programarBusqueda = () => {
      cancelarBusqueda();
      const texto = address?.value.trim().replace(/\s+/g,' ') || '';
      if (texto.length < 3) return;
      const turno = revision;
      espera = setTimeout(() => buscar(texto,turno), 750);
    };
    address?.addEventListener('input',programarBusqueda);
    address?.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.isComposing) e.preventDefault();
      if (e.key === 'Escape') cancelarBusqueda();
    });
    map.on('click', e => { cancelarBusqueda(); seleccionar(e.latlng); });
    box.querySelector('[data-map-center]').addEventListener('click',()=>{cancelarBusqueda(); seleccionar(map.getCenter());});
    box.querySelector('[data-map-clear]').addEventListener('click',()=>{cancelarBusqueda(); limpiar();});
    box.querySelector('[data-map-city]').addEventListener('change',e=>{
      if (!e.target.value) { ciudad=''; foco=centroCobertura; map.setView(foco,12); programarBusqueda(); return; }
      const [a,b,z]=e.target.value.split(',').map(Number);
      ciudad = e.target.selectedOptions?.[0]?.textContent.trim() || '';
      if (!municipiosCobertura.has(normalizar(ciudad))) { ciudad=''; foco=centroCobertura; map.setView(foco,12); programarBusqueda(); return; }
      foco = [a,b];
      map.setView([a,b],z||13);
      programarBusqueda();
    });
  });
  document.querySelectorAll('[data-map-view]').forEach(canvas => {
    const punto=coordenadas(canvas.dataset.lat,canvas.dataset.lng);
    if (!punto || !window.L) {canvas.textContent='Mapa no disponible. Usa el enlace de Google Maps.';return;}
    try {const map=crearMapa(canvas,punto,17); L.marker(punto,{title:'Ubicación del consultorio'}).addTo(map);} catch {canvas.textContent='Mapa no disponible. Usa el enlace de Google Maps.';}
  });
})();
