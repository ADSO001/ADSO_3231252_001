import { responder, sugerencias, normalizarRol, resolverPestana } from './chatbot-engine.js';

const script = document.querySelector('script[data-sig-chatbot]');
const rol = normalizarRol(script?.dataset.rol);
const activarPestana = () => {
  const id = resolverPestana(rol, location.pathname, location.hash);
  if (id) {
    const tab = document.getElementById(id);
    if (tab) { tab.click(); tab.focus({ preventScroll: true }); }
  }
};
window.addEventListener('hashchange', activarPestana);
activarPestana();

const host = document.createElement('div');
host.id = 'sigcmi-chatbot';
host.setAttribute('data-sig-i18n-ignore', 'true');
host.setAttribute('lang', 'es');
host.hidden = true;
const shadow = host.attachShadow({ mode: 'open' });
const css = document.createElement('link');
css.rel = 'stylesheet';
css.href = '/css/chatbot.css';
css.addEventListener('load', () => { host.hidden = false; }, { once: true });
shadow.append(css);
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
};
const icon = (name) => {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'})) svg.setAttribute(k,v);
  const paths = {chat:['M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.8-4A8.5 8.5 0 1 1 21 11.5Z','M8 10h8M8 14h5'],close:['m6 6 12 12M18 6 6 18'],reset:['M3 12a9 9 0 1 1 3 6.7M3 4v8h8'],send:['m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13']};
  for (const d of paths[name]) { const p = document.createElementNS(ns,'path'); p.setAttribute('d',d); svg.append(p); }
  return svg;
};
const button = (cls, label, symbol) => {
  const b = el('button', cls); b.type = 'button'; b.setAttribute('aria-label',label); b.title = label;
  if (symbol) b.append(icon(symbol)); else b.textContent = label;
  return b;
};
const launcher = button('launcher','Abrir asistente SIGCMI','chat');
launcher.append(el('span','launcher-text','Asistente'));
launcher.setAttribute('aria-expanded','false'); launcher.setAttribute('aria-controls','chat-panel');
const panel = el('section','panel'); panel.id = 'chat-panel'; panel.hidden = true;
panel.setAttribute('role','region'); panel.setAttribute('aria-labelledby','chat-title');
const header = el('header','header');
const avatar = el('div','avatar'); avatar.append(icon('chat'));
const titleWrap = el('div','title-wrap'); const title = el('h2','title','Asistente SIGCMI'); title.id='chat-title';
titleWrap.append(title,el('p','subtitle','Guía virtual del sistema'));
const reset = button('icon-button','Reiniciar conversación','reset');
const close = button('icon-button','Cerrar asistente','close');
header.append(avatar,titleWrap,reset,close);
const notice = el('p','notice','Asistencia de navegación. No compartas datos clínicos, contraseñas ni información personal.');
const log = el('div','messages'); log.setAttribute('role','log'); log.setAttribute('aria-live','polite'); log.setAttribute('aria-label','Conversación'); log.setAttribute('aria-relevant','additions'); log.tabIndex = 0;
const quick = el('div','quick'); quick.setAttribute('role','group'); quick.setAttribute('aria-label','Preguntas sugeridas');
const quickTitle = el('p','quick-title','¿En qué te puedo ayudar?');
const chips = el('div','chips'); quick.append(quickTitle,chips);
const form = el('form','composer'); form.setAttribute('data-no-loading','');
const input = el('input','input'); input.type='text'; input.maxLength=350; input.placeholder='Escribe tu pregunta…'; input.setAttribute('aria-label','Escribe tu pregunta'); input.autocomplete='off';
const send = button('send','Enviar mensaje','send'); send.type='submit'; send.disabled=true;
form.append(input,send);
const foot = el('p','foot','Respuestas automáticas · Sin conexión a IA externa');
panel.append(header,notice,log,quick,form,foot); shadow.append(panel,launcher); document.body.append(host);
let abierto = false;
function setOpen(value) {
  abierto = value; panel.hidden = !value; launcher.setAttribute('aria-expanded', String(value));
  launcher.setAttribute('aria-label', value ? 'Cerrar asistente SIGCMI' : 'Abrir asistente SIGCMI');
  launcher.title = value ? 'Cerrar asistente SIGCMI' : 'Abrir asistente SIGCMI';
  if (value) { input.focus(); log.scrollTop=log.scrollHeight; } else launcher.focus();
}
function addMessage(text, kind, actions=[]) {
  const item = el('div',`message ${kind}`);
  item.append(el('span','sr-only',kind === 'user' ? 'Tú: ' : 'Asistente: '),el('p','bubble',text));
  if (actions.length) {
    const links = el('div','links');
    for (const action of actions) {
      const a = el('a','action',`${action.label} →`); a.href=action.href;
      a.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
        const url = new URL(a.href);
        const id = resolverPestana(rol,url.pathname,url.hash);
        if (id && url.pathname === location.pathname && document.getElementById(id)) {
          event.preventDefault(); setOpen(false); document.getElementById(id).click(); document.getElementById(id).focus();
        }
      });
      links.append(a);
    }
    item.append(links);
  }
  log.append(item);
  while (log.children.length > 60) log.firstElementChild.remove();
  log.scrollTop=log.scrollHeight;
}
function start() {
  log.replaceChildren();
  addMessage('¡Hola! Soy el asistente de SIGCMI. Te puedo guiar por las funciones del sistema. Selecciona una pregunta rápida o escribe la tuya.', 'bot');
  input.value=''; send.disabled=true;
}
function submit(text) {
  const value=String(text).trim().slice(0,350); if (!value) return;
  addMessage(value,'user');
  const answer=responder(value,rol); addMessage(answer.text,'bot',answer.actions);
  input.value=''; send.disabled=true; input.focus();
}
for (const question of sugerencias(rol)) { const chip=button('chip',question); chip.addEventListener('click',()=>submit(question)); chips.append(chip); }
launcher.addEventListener('click',()=>setOpen(!abierto)); close.addEventListener('click',()=>setOpen(false));
reset.addEventListener('click',()=>{start();input.focus();});
input.addEventListener('input',()=>{send.disabled=!input.value.trim();});
form.addEventListener('submit',event=>{event.preventDefault();submit(input.value);});
shadow.addEventListener('keydown',event=>{if (event.key==='Escape' && abierto) {event.preventDefault();event.stopPropagation();setOpen(false);}});
// Los mensajes solo viven en memoria de esta página. No se guardan ni se transmiten.
window.addEventListener('pagehide',()=>{start();panel.hidden=true;abierto=false;launcher.setAttribute('aria-expanded','false');launcher.setAttribute('aria-label','Abrir asistente SIGCMI');});
start();
