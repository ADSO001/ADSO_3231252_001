(() => {
  'use strict';
  const centroCobertura = [4.829,-75.683];
  const municipiosCobertura = new Set(['pereira','dosquebradas']);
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
    let espera, solicitud, skeletonTimer, revision = 0, ciudad = '', foco = centroCobertura;
    const cache = new Map();
    const skeleton = document.createElement('div');
    skeleton.className = 'sig-load-skeleton'; skeleton.hidden = true;
    skeleton.setAttribute('aria-hidden','true');
    for (let i = 0; i < 3; i++) {
      const row = document.createElement('div'); row.className = 'sig-load-skeleton-row'; skeleton.appendChild(row);
    }
    resultados.insertAdjacentElement('beforebegin', skeleton);
    const detenerCarga = () => {
      clearTimeout(skeletonTimer); skeleton.hidden = true; resultados.removeAttribute('aria-busy');
    };
    const iniciarCarga = turno => {
      detenerCarga(); resultados.setAttribute('aria-busy','true');
      skeletonTimer = setTimeout(() => {
        if (turno !== revision) return;
        skeleton.hidden = false;
        estadoBusqueda.textContent = window.SIGCMILoading?.label(2) || 'Buscando dirección…';
      }, 180);
    };
    const normalizar = (texto) => String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    const cancelarBusqueda = () => {
      revision++;
      detenerCarga();
      clearTimeout(espera);
      solicitud?.abort();
      solicitud = null;
      resultados.replaceChildren();
      resultados.hidden = true;
      estadoBusqueda.textContent = '';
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
          .map(v => normalizar(v).replace(/^municipio de /, '')).find(v=>municipiosCobertura.has(v));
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
          map.setView(punto,17,{animate:!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches});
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
      iniciarCarga(turno);
      // Carrera explícita: incluso si fetch o json no reaccionan al abort, la UI termina.
      let timeout;
      const limite = new Promise((_, reject) => {
        timeout = setTimeout(() => { controller.abort(); reject(new Error('Tiempo de búsqueda agotado')); }, 12000);
        controller.signal.addEventListener('abort', () => reject(new Error('Búsqueda cancelada')), {once:true});
      });
      try {
        const url = new URL('/api/ubicaciones/buscar', window.location.origin);
        url.search = new URLSearchParams({q:texto,ciudad}).toString();
        const data = await Promise.race([limite, (async () => {
          const res = await fetch(url, {signal:controller.signal,credentials:'same-origin'});
          if (!res.ok) throw new Error('HTTP '+res.status);
          const body = await res.json();
          if (!Array.isArray(body?.features)) throw new Error('Respuesta inválida');
          return body;
        })()]);
        const opciones = opcionesDe(data.features);
        if (turno !== revision) return;
        if (cache.size >= 30) cache.delete(cache.keys().next().value);
        if (opciones.length) cache.set(clave,opciones);
        mostrarResultados(opciones);
      } catch {
        if (turno === revision) estadoBusqueda.textContent = 'No se pudo buscar la dirección.';
      } finally {
        clearTimeout(timeout);
        if (solicitud === controller) { solicitud = null; if (turno === revision) detenerCarga(); }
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
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (!solicitud && resultados.hidden) programarBusqueda(); }
      if (e.key === 'Escape') cancelarBusqueda();
    });
    map.on('click', e => { cancelarBusqueda(); seleccionar(e.latlng); });
    box.querySelector('[data-map-center]').addEventListener('click',()=>{cancelarBusqueda(); seleccionar(map.getCenter());});
    box.querySelector('[data-map-clear]').addEventListener('click',()=>{cancelarBusqueda(); limpiar();});
    box.querySelector('[data-map-city]').addEventListener('change',e=>{
      if (!e.target.value) { ciudad=''; foco=centroCobertura; map.setView(foco,12); programarBusqueda(); return; }
      const [a,b,z]=e.target.value.split(',').map(Number);
      ciudad = e.target.value === '4.8143,-75.6946' ? 'Pereira' : e.target.value === '4.8417,-75.6701' ? 'Dosquebradas' : '';
      if (!municipiosCobertura.has(normalizar(ciudad))) { ciudad=''; foco=centroCobertura; map.setView(foco,12); programarBusqueda(); return; }
      foco = [a,b];
      map.setView([a,b],z||13,{animate:!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches});
      programarBusqueda();
    });
  });
  document.querySelectorAll('[data-map-view]').forEach(canvas => {
    const punto=coordenadas(canvas.dataset.lat,canvas.dataset.lng);
    if (!punto || !window.L) {canvas.textContent='Mapa no disponible. Usa el enlace de Google Maps.';return;}
    try {const map=crearMapa(canvas,punto,17); L.marker(punto,{title:'Ubicación del consultorio'}).addTo(map);} catch {canvas.textContent='Mapa no disponible. Usa el enlace de Google Maps.';}
  });
})();
