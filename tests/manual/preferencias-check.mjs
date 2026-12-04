import { readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const root = new URL('../../', import.meta.url);
const files = readdirSync(new URL('views/',root),{recursive:true}).filter(f=>f.endsWith('.pug'));
let count = 0;
for (const f of files) {
  const s = readFileSync(new URL('views/'+f.replaceAll('\\','/'),root),'utf8');
  if (!/^\s*head\s*$/m.test(s)) continue;
  for(const asset of ['/css/preferences.css','/js/i18n-catalog.js','/js/preferences.js']) assert(s.includes(asset),`${f}: missing ${asset}`);
  const include = s.match(/^\s*include (\S*theme-bootstrap\.pug)\s*$/m);
  assert(include, `${f}: falta arranque anticipado del tema`);
  const absolute = resolve(dirname(fileURLToPath(new URL('views/'+f.replaceAll('\\','/'),root))),include[1]);
  assert(readFileSync(absolute,'utf8').includes('sigcmi.theme'));
  const head = s.slice(s.indexOf('head'),s.indexOf('script(src="/js/preferences.js")'));
  assert(head.indexOf('theme-bootstrap.pug') < head.indexOf('/css/preferences.css'), `${f}: arranque debe preceder a CSS`);
  const pref = s.indexOf('script(src="/js/preferences.js")');
  assert(head.includes('/js/i18n-catalog.js'), `${f}: catálogo debe cargarse antes del motor`);
  const indent = s.match(/^([ \t]*)head[ \t]*$/m)[1];
  const body = s.search(new RegExp('^'+indent+'body(?:[.( ]|$)','m'));
  if (body !== -1) assert(pref < body, `${f}: preferencias deben ejecutarse antes de body`);
  count++;
}
const sandbox={window:{}};
vm.runInNewContext(readFileSync(new URL('public/js/i18n-catalog.js',root),'utf8'),sandbox);
const dictionary=sandbox.window.SIGCMI_TRANSLATIONS;
for (const [es,en] of Object.entries({'Panel principal':'Dashboard','Pacientes':'Patients','Contraseña':'Password','Confirmar cita':'Confirm appointment','Historia clínica':'Medical record'})) assert.equal(dictionary[es],en);
const script = readFileSync(new URL('public/js/preferences.js',root),'utf8');
new vm.Script(script);
assert(!/getImageData|\.getContext\(/.test(script),'Theme must not depend on canvas readback');
const themeCss = readFileSync(new URL('public/css/preferences.css',root),'utf8');
assert(themeCss.includes('--sig-dark-page: #141922'));
assert(themeCss.includes('logo-dark.png'));
assert(themeCss.includes('--sig-dark-border: #2d3540'));
assert(themeCss.includes('linear-gradient(135deg,#202833 0%,#1b222c 50%,#1e2631 100%)'));
const landing = readFileSync(new URL('views/mainview.pug',root),'utf8');
assert(landing.includes('/css/output.css') && !landing.includes('cdn.tailwindcss.com'));
assert(landing.includes('sig-security-panel'));
assert(script.indexOf("if (theme === 'dark') adaptSheets();") < script.indexOf("document.addEventListener('DOMContentLoaded', mount"));
assert(readFileSync(new URL('public/img/logo-dark.png',root)).length > 0);
for (const view of ['login','forgotPassword','resetPassword','medicalRegistration','pacientRegistration']) {
  assert(readFileSync(new URL(`views/${view}.pug`,root),'utf8').includes('sig-auth-surface'));
}
console.log(`OK: ${count} páginas/layouts integrados; ${Object.keys(dictionary).length} traducciones; sintaxis JavaScript válida.`);
const locales=sandbox.window.SIGCMI_LOCALES;
for (const locale of ['fr','de','pt']) {
  assert.deepEqual(Object.keys(locales[locale]),Object.keys(dictionary),`${locale}: claves incompletas`);
  for (const key of Object.keys(dictionary)) assert(typeof locales[locale][key]==='string' && locales[locale][key].trim(),`${locale}: ${key}`);
  assert(script.includes(`value="${locale}" translate="no"`));
}
for (const [locale,expected] of Object.entries({fr:['Préférences','Se connecter','Mot de passe'],de:['Einstellungen','Anmelden','Passwort'],pt:['Preferências','Entrar','Senha']})) {
  assert.deepEqual(['Preferencias','Iniciar sesión','Contraseña'].map(k=>locales[locale][k]),expected);
}
console.log(`OK: cinco idiomas; ${Object.keys(dictionary).length} entradas por idioma traducido (4.476 traducciones).`);
