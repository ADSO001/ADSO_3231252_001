/* SIGCMI: preferencias locales de tema e idioma, compartidas por todas las vistas. */
(() => {
  'use strict';
  const root = document.documentElement;
  const dictionaries = { en: window.SIGCMI_TRANSLATIONS || {}, ...(window.SIGCMI_LOCALES || {}) };
  const languages = Object.freeze(['es','en','fr','de','pt']);
  const normalizeLanguage = value => languages.includes(value) ? value : 'es';
  const THEME_KEY = 'sigcmi.theme';
  const LANGUAGE_KEY = 'sigcmi.language';
  const read = (key, fallback) => { try { return localStorage.getItem(key) || fallback; } catch { return fallback; } };
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage may be disabled */ } };
  let theme = read(THEME_KEY, 'light') === 'dark' ? 'dark' : 'light';
  let language = normalizeLanguage(read(LANGUAGE_KEY, 'es'));
  root.dataset.sigTheme = theme;
  root.lang = language;
  const originalText = new WeakMap();
  const originalAttrs = new WeakMap();
  const skip = 'script,style,noscript,textarea,code,pre,[data-sig-i18n-ignore],[translate="no"]';
  const own = (dictionary, key) => Object.prototype.hasOwnProperty.call(dictionary, key);
  const terms = ['Lunes','Martes','Miércoles','Miercoles','Jueves','Viernes','Sábado','Sabado','Domingo','Lun','Mar','Mié','Mie','Jue','Vie','Sáb','Sab','Dom','enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const dayRegex = new RegExp('(?<![\\p{L}])(' + terms.join('|') + ')(?![\\p{L}])', 'giu');
  const dates = (s, target) => {
    const dictionary = dictionaries[target] || {};
    const dayLookup = Object.fromEntries(terms.map(x => [x.toLowerCase(), dictionary[x] || x]));
    const translated = s.replace(dayRegex, m => dayLookup[m.toLowerCase()] || m);
    if (target === 'en') return translated.replace(/(\d{1,2}) de ([A-Za-z]+)/g, '$2 $1');
    if (target === 'fr') return translated.replace(/(\d{1,2}) de /g, '$1 ');
    if (target === 'de') return translated.replace(/(\d{1,2}) de /g, '$1. ');
    return translated;
  };
  const translate = (value, target = language) => {
    if (target === 'es' || !languages.includes(target) || typeof value !== 'string') return value;
    const dictionary = dictionaries[target] || {};
    const s = value.trim();
    if (!s) return value;
    if (own(dictionary,s)) return value.replace(s, () => dictionary[s]);
    const t = x => translate(x, target);
    const date = x => dates(x, target);
    const pick = (en,fr,de,pt) => ({en,fr,de,pt})[target];
    let result = s;
    const patterns = [
      [/^SIGCMI - (.+)$/, (_,x) => `SIGCMI - ${t(x)}`],
      [/^(.+) - SIGCMI$/, (_,x) => `${t(x)} - SIGCMI`],
      [/^Hola, Dr\. (.+)\. ¿En qué podemos ayudarte hoy\?$/, (_,n) => pick(`Hello, Dr. ${n}. How can we help you today?`,`Bonjour, Dr ${n}. Comment pouvons-nous vous aider aujourd’hui ?`,`Hallo, Dr. ${n}. Wie können wir Ihnen heute helfen?`,`Olá, Dr. ${n}. Como podemos ajudar hoje?`)],
      [/^Hola, (.+)\. ¿Cómo podemos ayudarte\?$/, (_,n) => pick(`Hello, ${n}. How can we help you?`,`Bonjour, ${n}. Comment pouvons-nous vous aider ?`,`Hallo, ${n}. Wie können wir Ihnen helfen?`,`Olá, ${n}. Como podemos ajudar?`)],
      [/^(\d+) pendientes$/, (_,n) => `${n} ${t('Pendientes').toLocaleLowerCase(target)}`],
      [/^Especialista · (.+)$/, (_,x) => `${t('Especialista')} · ${t(x)}`],
      [/^Lista de Citas \((\d+)\)$/, (_,n) => `${t('Listado de Citas')} (${n})`],
      [/^Semana del (.+) al (.+)$/, (_,a,b) => pick(`Week of ${date(a)} to ${date(b)}`,`Semaine du ${date(a)} au ${date(b)}`,`Woche vom ${date(a)} bis ${date(b)}`,`Semana de ${date(a)} a ${date(b)}`)],
      [/^(\d+) años?$/, (_,n) => `${n} ${pick(n==='1'?'year':'years',n==='1'?'an':'ans',n==='1'?'Jahr':'Jahre',n==='1'?'ano':'anos')}`],
      [/^(\d+) guías? disponibles?$/, (_,n) => pick(`${n} ${n==='1'?'guide':'guides'} available`,`${n} ${n==='1'?'guide disponible':'guides disponibles'}`,`${n} ${n==='1'?'verfügbarer Leitfaden':'verfügbare Leitfäden'}`,`${n} ${n==='1'?'guia disponível':'guias disponíveis'}`)],
      [/^(\d+) historias clínicas archivadas$/, (_,n) => `${n} ${t('historias clínicas archivadas')}`],
      [/^Historia clínica #(.+)$/, (_,n) => `${t('Historia clínica')} #${n}`],
      [/^Debes agendar tu cita con al menos (\d+) horas de anticipación\.$/, (_,n) => pick(`Book your appointment at least ${n} hours in advance.`,`Prenez rendez-vous au moins ${n} heures à l’avance.`,`Buchen Sie Ihren Termin mindestens ${n} Stunden im Voraus.`,`Agende sua consulta com pelo menos ${n} horas de antecedência.`)],
      [/^Puedes configurar máximo 4 franjas por día en (.+)\.$/, (_,d) => pick(`You can configure up to 4 time slots per day on ${date(d)}.`,`Vous pouvez configurer au maximum 4 créneaux par jour le ${date(d)}.`,`Sie können am ${date(d)} höchstens 4 Zeitfenster pro Tag festlegen.`,`Você pode configurar até 4 faixas por dia em ${date(d)}.`)],
      [/^En (.+), la hora de fin \((.+)\) debe ser mayor que la hora de inicio \((.+)\)\.$/, (_,d,a,b) => pick(`On ${date(d)}, the end time (${a}) must be later than the start time (${b}).`,`Le ${date(d)}, l’heure de fin (${a}) doit être postérieure à l’heure de début (${b}).`,`Am ${date(d)} muss die Endzeit (${a}) nach der Startzeit (${b}) liegen.`,`Em ${date(d)}, a hora final (${a}) deve ser posterior à inicial (${b}).`)],
      [/^En (.+), las franjas \((.+)\) y \((.+)\) se cruzan\.$/, (_,d,a,b) => pick(`On ${date(d)}, the time slots (${a}) and (${b}) overlap.`,`Le ${date(d)}, les créneaux (${a}) et (${b}) se chevauchent.`,`Am ${date(d)} überschneiden sich die Zeitfenster (${a}) und (${b}).`,`Em ${date(d)}, as faixas (${a}) e (${b}) se sobrepõem.`)],
      [/^Cita original: (.+) a las (.+)$/, (_,d,h) => `${t('Cita original:')} ${date(d)} ${pick('at','à','um','às')} ${h}`],
      [/^(\d{4}-\d{2}-\d{2}) a las (.+)$/, (_,d,h) => `${d} ${pick('at','à','um','às')} ${h}`],
      [/^Fecha de nacimiento: (.+?)(?: · Edad: (\d+) años)?$/, (_,d,a) => `${t('Fecha de nacimiento:')} ${t(d)}${a ? ` · ${t('Edad:')} ${t(a+' años')}` : ''}`],
      [/^Teléfono: (.+) · Emergencia: (.+)$/, (_,a,b) => `${t('Teléfono:')} ${t(a)} · ${t('Emergencia:')} ${t(b)}`],
    ];
    for (const [pattern, fn] of patterns) if (pattern.test(s)) { result = s.replace(pattern, fn); break; }
    if (result === s) {
      const prefix = /^(Documento N°|Expediente:|Fecha:|Fecha de elaboración:|Motivo:|Diagnóstico:|Teléfono:|Documento:|Registro profesional:|Especialidad:|Médico:|Paciente:|Horario actual:|Edad:|Tarjeta profesional:|Error del servidor:|Tarjeta Prof:|Atención registrada por:|Cita:|Código CIE-10:|Emergencia:)\s*(.+)$/;
      const match = s.match(prefix);
      if (match) result = `${t(match[1])} ${match[2]}`;
      else if (/^Dr\(a\)\. /.test(s)) result = s.replace(/^Dr\(a\)\. /,'Dr. ');
      else if (/^Dr\. .+ · .+$/.test(s)) { const pos=s.lastIndexOf(' · '); result=s.slice(0,pos+3)+t(s.slice(pos+3)); }
      else if (/^Dr\. .+ - .+$/.test(s)) { const pos=s.lastIndexOf(' - '); const tail=s.slice(pos+3); result=s.slice(0,pos+3)+tail.replace(/^(.+?)( \(\$.*\))?$/,(_,sp,price)=>t(sp)+(price||'')); }
      else if (/^(?:Lun|Mar|Mié|Mie|Jue|Vie|Sáb|Sab|Dom|Lunes|Martes|Miércoles|Jueves|Viernes|Sábado|Domingo)\b.*\d/i.test(s) || /^\d{1,2}\s+(?:de\s+)?(?:ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)/i.test(s)) result = date(s);
    }
    return result === s ? value : value.replace(s, () => result);
  };
  function localizeText(node) {
    const parent = node.parentElement;
    if (!parent || parent.closest(skip)) return;
    let previous = originalText.get(node);
    if (!previous || node.data !== previous.rendered) previous = { source: node.data, rendered: node.data };
    const rendered = translate(previous.source);
    // HTML options without an explicit value derive their form value from their text.
    if (rendered !== node.data && parent.tagName === 'OPTION' && !parent.hasAttribute('value')) parent.value = previous.source.trim();
    previous.rendered = rendered;
    originalText.set(node, previous);
    if (node.data !== rendered) node.data = rendered;
  }
  const attrs = ['placeholder','title','aria-label','alt','data-tooltip','content','value'];
  function localizeAttrs(el) {
    if (el.closest('[data-sig-i18n-ignore],[translate="no"]')) return;
    let map = originalAttrs.get(el);
    if (!map) { map = new Map(); originalAttrs.set(el, map); }
    for (const attr of attrs) {
      if (!el.hasAttribute(attr)) continue;
      if (attr === 'content' && !el.matches('meta[name="description"]')) continue;
      if (attr === 'value' && !el.matches('input[type="button"],input[type="submit"],input[type="reset"]')) continue;
      const current = el.getAttribute(attr);
      let prev = map.get(attr);
      if (!prev || current !== prev.rendered) prev = { source: current, rendered: current };
      prev.rendered = translate(prev.source);
      map.set(attr, prev);
      if (current !== prev.rendered) el.setAttribute(attr, prev.rendered);
    }
  }
  function localizeTree(node) {
    if (node.nodeType === 3) return localizeText(node);
    if (node.nodeType !== 1 && node.nodeType !== 9) return;
    if (node.nodeType === 1) localizeAttrs(node);
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const child = walker.currentNode;
      if (child.nodeType === 3) localizeText(child); else localizeAttrs(child);
    }
  }
  // Deterministic, role-based palette: never read pixels from a canvas.
  // Privacy protections (e.g. Brave Shields) can alter canvas readback colors.
  // Neutral surfaces are always neutral; semantic colors are reserved for status/accent UI.
  const palette = {
    surface: '#1b222c', raised: '#252e3a', selected: '#344254', control: '#34465e', hover: '#40536d',
    text: '#f0f3f8', secondary: '#c0cad8', muted: '#a9b6c8', line: '#2d3540', strongLine: '#424c59',
    blue: { tint: '#20334d', solid: '#24528b', text: '#9ac5ff', line: '#42699b' },
    green: { tint: '#19392e', solid: '#206044', text: '#8be2b4', line: '#397d5d' },
    red: { tint: '#3d252b', solid: '#8b3540', text: '#ffb2b5', line: '#99505a' },
    amber: { tint: '#3c3221', solid: '#79541f', text: '#f5d28a', line: '#91703b' },
    violet: { tint: '#322c48', solid: '#594987', text: '#d2bfff', line: '#7969ab' }
  };
  const colors = /var\(--[\w-]+\)|#[\da-f]{3,8}\b|(?:rgba?|hsla?|oklch|oklab)\((?:[^()]|\([^()]*\))*\)|\b(?:white|black|whitesmoke|gray|grey|navy|red|green|blue)\b/gi;
  const names = {white:'#fff',black:'#000',whitesmoke:'#f5f5f5',gray:'#808080',grey:'#808080',navy:'#000080',red:'#f00',green:'#008000',blue:'#00f'};
  const clamp = n => Math.max(0, Math.min(1, n));
  const srgb = n => 255 * clamp(n <= .0031308 ? 12.92*n : 1.055*Math.pow(n,1/2.4)-.055);
  function fromOklab(l,a,b) {
    const x=(l+.3963377774*a+.2158037573*b)**3;
    const y=(l-.1055613458*a-.0638541728*b)**3;
    const z=(l-.0894841775*a-1.291485548*b)**3;
    return [srgb(4.0767416621*x-3.3077115913*y+.2309699292*z),srgb(-1.2684380046*x+2.6097574011*y-.3413193965*z),srgb(-.0041960863*x-.7034186147*y+1.707614701*z)];
  }
  const number = (s, scale=1) => s.endsWith('%') ? parseFloat(s)*scale/100 : Number(s);
  function parseColor(value) {
    let raw=value.trim().toLowerCase();
    let family=null;
    if (raw.startsWith('var(')) {
      const key=raw.slice(4,-1);
      if (!key.startsWith('--color-')) return null;
      const match=key.match(/^--color-(\w+?)(?:-\d+)?$/);
      family=match?.[1] || null;
      raw=getComputedStyle(root).getPropertyValue(key).trim().toLowerCase();
      if (!raw) return null;
    }
    raw=names[raw] || raw;
    let rgb, alpha='1';
    if (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(raw)) {
      let h=raw.slice(1); if(h.length<=4)h=[...h].map(c=>c+c).join('');
      rgb=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)); if(h.length===8)alpha=String(parseInt(h.slice(6,8),16)/255);
    } else {
      const fn=raw.match(/^(rgba?|oklch|oklab|hsla?)\((.*)\)$/);
      if(!fn)return null;
      const [main,opacity]=fn[2].split(/\s*\/\s*/,2);
      const parts=main.trim().split(/[\s,]+/);
      alpha=opacity || parts[3] || '1';
      if(fn[1].startsWith('rgb')) rgb=parts.slice(0,3).map(x=>number(x,255));
      else if(fn[1]==='oklch'||fn[1]==='oklab') {
        const l=number(parts[0]), a=number(parts[1],.4), b=fn[1]==='oklch'?parseFloat(parts[2])*Math.PI/180:number(parts[2],.4);
        rgb=fn[1]==='oklch'?fromOklab(l,a*Math.cos(b),a*Math.sin(b)):fromOklab(l,a,b);
      } else {
        const h=((parseFloat(parts[0])%360)+360)%360/60,s=number(parts[1]),l=number(parts[2]);
        const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(h%2-1)),m=l-c/2;
        rgb=([ [c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x] ][Math.floor(h)]||[0,0,0]).map(v=>(v+m)*255);
      }
    }
    if(!rgb || rgb.some(v=>!Number.isFinite(v)))return null;
    return {rgb,alpha,family};
  }
  function getFamily(r,g,b,family) {
    if(['white','black','gray','slate','neutral','zinc','stone'].includes(family))return null;
    if(['blue','sky','cyan','indigo'].includes(family))return 'blue';
    if(['green','emerald','teal','lime'].includes(family))return 'green';
    if(['red','rose','pink'].includes(family))return 'red';
    if(['amber','yellow','orange'].includes(family))return 'amber';
    if(['purple','violet','fuchsia'].includes(family))return 'violet';
    const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
    // Explicitly recognize the pale status shades used by existing SIGCMI badges.
    if (max >= 230) {
      if (r-g>=9 && r-b>=9 && Math.abs(g-b)<14) return 'red';
      if (g-r>=9 && g-b>=5) return 'green';
      if (b-r>=16 && b-g>=6) return 'blue';
      if (r-b>=16 && g-b>=10 && r-g<50) return 'amber';
    }
    // The absolute chroma threshold prevents white / grays from becoming colored.
    if(d<24 || (max<100 && d<48) || (max-min<48 && b>=g && g>=r && b-r<48))return null;
    let h=max===r?(g-b)/d:max===g?2+(b-r)/d:4+(r-g)/d;
    h=(h*60+360)%360;
    return h<18||h>=330?'red':h<75?'amber':h<175?'green':h<255?'blue':'violet';
  }
  function darkColor(value,role,context='') {
    const parsed=parseColor(value);if(!parsed)return null;
    const {rgb:[r,g,b],alpha,family}=parsed;
    const opacity=alpha.startsWith('var(')?1:number(alpha);
    if(opacity===0)return null;
    const light=(Math.max(r,g,b)+Math.min(r,g,b))/2;
    const hue=getFamily(r,g,b,family), tone=hue?palette[hue]:null;
    let result;
    if(role==='text') {
      if(light>=235 && !tone)return null; // white text on primary actions stays white
      result=tone?tone.text:light<105?palette.text:light<185?palette.secondary:palette.muted;
    } else if(role==='border') {
      // Neutral separators; blue is reserved for focus, not card or section outlines.
      const focus = /(?:focus|outline|ring-)/i.test(context);
      const status = hue && hue !== 'blue' && /(?:badge|status|estado|pill|pastel|error|success|warning|notificacion|border-(?:red|green|emerald|amber|yellow|orange))/i.test(context);
      result=focus ? (tone ? tone.line : palette.strongLine) : status ? tone.line : light>170 || hue==='blue' ? palette.line : palette.strongLine;
    } else {
      if(light<80 && (opacity<.82 || /(?:backdrop|overlay|bg-black\\\/)/i.test(context)))return null;
      if(light>=235 && /(?:slider|switch).*::?(?:before|after)/i.test(context))return null;
      if(tone)result=light>=180?tone.tint:tone.solid;
      else result=light>=252?palette.surface:light>=220?palette.raised:light>=135?palette.selected:light<60?palette.control:palette.hover;
    }
    if(alpha==='1')return result;
    const h=result.slice(1);const channels=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16));
    return `rgb(${channels.join(' ')} / ${alpha})`;
  }
  const roleFor = p => /^(?:color|caret-color|text-decoration-color|fill|stroke|--tw-placeholder-color)$/.test(p) ? 'text' : /^(?:border(?:-.+)?|outline(?:-color)?|--tw-ring-color|--tw-divide-color)$/.test(p) ? 'border' : /^(?:background(?:-color|-image)?|--tw-gradient-(?:from|via|to))$/.test(p) ? 'background' : null;
  function adaptStyle(style, context='') {
    if (!style) return;
    const props = new Set([...Array.from(style), ...Array.from(style.cssText.matchAll(/(?:^|;)\s*([\w-]+)\s*:/g), m => m[1])]);
    for (const prop of props) {
      const role = roleFor(prop);
      if (!role) continue;
      const value = style.getPropertyValue(prop);
      if (!value || value.includes('light-dark(') || value.includes('url(')) continue;
      const adapted = value.replace(colors, token => {
        const dark = darkColor(token, role, context);
        return dark ? `light-dark(${token}, ${dark})` : token;
      });
      if (adapted !== value) style.setProperty(prop, adapted, style.getPropertyPriority(prop));
    }
  }
  const processed = new WeakSet();
  function adaptRules(rules, parentContext='') {
    for (const rule of rules || []) {
      if (rule.style && !processed.has(rule)) {
        if (!rule.selectorText || !/(?:\.sig-preferences|\[data-sig-theme|\[data-sig-booting)/.test(rule.selectorText)) adaptStyle(rule.style,rule.selectorText || parentContext);
        processed.add(rule);
      }
      if (rule.cssRules) adaptRules(rule.cssRules,rule.selectorText || parentContext);
    }
  }
  function adaptSheets() {
    for (const sheet of document.styleSheets) {
      if (sheet.href && new URL(sheet.href,location.href).origin !== location.origin) continue;
      if ((sheet.href && new URL(sheet.href,location.href).pathname === '/css/preferences.css') || sheet.ownerNode?.dataset?.file === '/css/preferences.css' || sheet.ownerNode?.dataset?.sigBootstrap !== undefined) continue;
      try { adaptRules(sheet.cssRules); } catch { /* cross-origin stylesheets */ }
    }
    document.querySelectorAll('[style]').forEach(adaptInline);
  }
  function adaptInline(el) {
    if (!el.matches('#firmaMedico,svg,[data-sig-signature],.sig-preferences *')) adaptStyle(el.style,typeof el.className==='string'?el.className:'');
  }
  // All views load this script as the last item in <head>, after their CSS.
  // Synchronous scripts wait for preceding blocking stylesheets, so the dark
  // palette is ready before the browser can render the document body.
  if (theme === 'dark') adaptSheets();
  const earlyStyles = new MutationObserver(records => {
    if (theme !== 'dark') return;
    let changed = false;
    for (const rec of records) {
      if (rec.type === 'attributes') { adaptInline(rec.target); continue; }
      for (const node of rec.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.hasAttribute('style')) adaptInline(node);
        node.querySelectorAll('[style]').forEach(adaptInline);
        if (node.matches('style,link[rel="stylesheet"]') || node.querySelector('style')) changed = true;
      }
    }
    if (changed) adaptSheets();
  });
  earlyStyles.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['style']});
  let themeSelect, languageSelect;
  function setTheme(value, persist = true) {
    theme = value === 'dark' ? 'dark' : 'light';
    if (theme === 'dark') adaptSheets();
    root.dataset.sigTheme = theme;
    if (themeSelect) themeSelect.value = theme;
    if (persist) save(THEME_KEY,theme);
  }
  function setLanguage(value, persist = true) {
    language = normalizeLanguage(value);
    root.lang = language;
    if (languageSelect) languageSelect.value = language;
    if (persist) save(LANGUAGE_KEY,language);
    localizeTree(document);
    document.dispatchEvent(new CustomEvent('sigcmi:languagechange', {detail:{language}}));
  }
  window.SIGCMIPreferences = Object.freeze({ setTheme, setLanguage, t: translate, get theme(){return theme;}, get language(){return language;} });
  function mount() {
    earlyStyles.disconnect();
    if (document.getElementById('sig-preferences')) return;
    const holder = document.createElement('aside');
    holder.id = 'sig-preferences'; holder.className = 'sig-preferences'; holder.setAttribute('aria-label','Preferencias');
    holder.innerHTML = `<button type="button" class="sig-preferences-trigger" aria-label="Preferencias" aria-expanded="false" aria-controls="sig-preferences-panel" title="Preferencias"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg><span>Preferencias</span></button><div class="sig-preferences-panel" id="sig-preferences-panel" hidden><p class="sig-preferences-heading">Preferencias</p><label class="sig-preferences-row"><span>Tema</span><select id="sig-theme-select"><option value="light">Claro</option><option value="dark">Oscuro</option></select></label><label class="sig-preferences-row"><span>Idioma</span><select id="sig-language-select"><option value="es" translate="no">Español</option><option value="en" translate="no">English</option><option value="fr" translate="no">Français</option><option value="de" translate="no">Deutsch</option><option value="pt" translate="no">Português</option></select></label></div>`;
    document.body.append(holder);
    const trigger = holder.querySelector('button'); const panel = holder.querySelector('.sig-preferences-panel');
    themeSelect = holder.querySelector('#sig-theme-select'); languageSelect = holder.querySelector('#sig-language-select');
    themeSelect.value = theme; languageSelect.value = language;
    const close = () => { panel.hidden = true; trigger.setAttribute('aria-expanded','false'); };
    trigger.addEventListener('click', () => { panel.hidden = !panel.hidden; trigger.setAttribute('aria-expanded',String(!panel.hidden)); });
    document.addEventListener('click', e => { if(!holder.contains(e.target)) close(); });
    holder.addEventListener('keydown', e => { if(e.key==='Escape'){close();trigger.focus();} });
    themeSelect.addEventListener('change', () => setTheme(themeSelect.value));
    languageSelect.addEventListener('change', () => setLanguage(languageSelect.value));
    // Language and theme are independent; new notifications/modals/labels are handled automatically.
    const observer = new MutationObserver(records => {
      let sheetsChanged = false;
      for (const rec of records) {
        if (rec.type === 'characterData') { localizeText(rec.target); if(rec.target.parentElement?.tagName==='STYLE') sheetsChanged=true; }
        else if (rec.type === 'attributes') { if (rec.attributeName === 'style') { if(theme==='dark')adaptInline(rec.target); } else localizeAttrs(rec.target); }
        else for (const node of rec.addedNodes) {
          localizeTree(node);
          if(node.nodeType===1){if(theme==='dark'){if(node.hasAttribute('style'))adaptInline(node);node.querySelectorAll('[style]').forEach(adaptInline);} if(node.matches('style,link[rel="stylesheet"]') || node.querySelector('style')) sheetsChanged=true;}
        }
      }
      if (sheetsChanged && theme === 'dark') adaptSheets();
    });
    observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:[...attrs,'style']});
    setTheme(theme,false); setLanguage(language,false);
    // Restore hover transitions after the initial themed frame has painted.
    requestAnimationFrame(() => requestAnimationFrame(() => { delete root.dataset.sigBooting; }));
  }
  document.addEventListener('DOMContentLoaded', mount, {once:true});
  window.addEventListener('load', () => { if(theme==='dark')adaptSheets(); });
  window.addEventListener('storage', e => { if(e.key===THEME_KEY)setTheme(e.newValue,false); if(e.key===LANGUAGE_KEY)setLanguage(e.newValue,false); });
})();
