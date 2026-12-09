import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const code = readFileSync(new URL('../public/js/interaction-loading.js', import.meta.url), 'utf8');
function setup() {
  class Element {
    constructor() { this.attrs = new Map(); this.children = []; const classes = new Set(); this.classList = {add: v => classes.add(v), remove: v => classes.delete(v), contains: v => classes.has(v)}; }
    setAttribute(k,v) { this.attrs.set(k,v); } getAttribute(k) { return this.attrs.get(k) ?? null; } hasAttribute(k) { return this.attrs.has(k); } removeAttribute(k) { this.attrs.delete(k); }
    append(...nodes) { this.children.push(...nodes); } closest() { return this.anchor || null; }
  }
  class Form extends Element { constructor() { super(); this.action='https://sigcmi.test/save'; this.method='POST'; this.target=''; } querySelector() { return null; } }
  const root = new Element(); root.lang='es'; const body = new Element(); const events = {}; const timers = new Map(); let seq=0;
  const document={documentElement:root,body,readyState:'complete',createElement:()=>new Element()};
  const window={addEventListener:(k,f)=>events[k]=f}; const location=new URL('https://sigcmi.test/patientPanel');
  runInNewContext(code,{window,document,location,URL,Element,HTMLFormElement:Form,setTimeout:(f,ms)=>{timers.set(++seq,{f,ms});return seq;},clearTimeout:id=>timers.delete(id)});
  const advance=ms=>{for(const [id,t] of [...timers]) if(t.ms===ms){timers.delete(id);t.f();}};
  const submit=(form,button,defaultPrevented=false)=>{const event={target:form,submitter:button,defaultPrevented,preventDefault(){this.defaultPrevented=true;}}; events.submit(event); return event;};
  const click=(href,opts={})=>{const a=new Element();a.href=href;a.target=opts.target||'';a.setAttribute('href',href);const el=new Element();el.anchor=a;events.click({target:el,button:0,...opts});};
  return {api:window.SIGCMILoading,root,events,advance,submit,click,Form,Element,progress:body.children[0],notice:body.children[1]};
}
test('quick operations never flash; delayed operations show and clear real activity',()=>{const s=setup();const end=s.api.begin('fast');end();s.advance(180);assert.equal(s.notice.hidden,true);const finish=s.api.begin('slow');s.advance(180);assert.equal(s.notice.hidden,false);finish();assert.equal(s.notice.hidden,true);});
test('duplicate key is blocked and button state is restored',()=>{const s=setup();const button=new s.Element();const end=s.api.begin('save',{button});assert.equal(button.getAttribute('aria-busy'),'true');assert.equal(s.api.begin('save'),null);end();assert.equal(button.getAttribute('aria-busy'),null);assert.equal(button.classList.contains('sig-load-button'),false);});
test('native submissions respect cancellation and preserve named button values',()=>{const s=setup();const f=new s.Form(),b=new s.Element();b.setAttribute('name','operation');b.setAttribute('value','save');s.submit(f,b,true);assert.equal(b.getAttribute('aria-busy'),null);assert.equal(s.submit(f,b).defaultPrevented,false);assert.equal(b.getAttribute('value'),'save');assert.equal(s.submit(f,b).defaultPrevented,true);s.events.pageshow({persisted:true});assert.equal(s.submit(f,b).defaultPrevented,false);});
test('navigation skips external links, anchor jumps and modified clicks',()=>{const s=setup();s.click('https://other.test/');s.click('#modal');s.click('https://sigcmi.test/next',{ctrlKey:true});s.click('https://sigcmi.test/next',{target:'_blank'});s.advance(180);assert.equal(s.notice.hidden,true);s.click('https://sigcmi.test/next');s.advance(180);assert.equal(s.notice.hidden,false);s.advance(30000);assert.equal(s.notice.hidden,true);});
test('concurrent activity remains visible until the last request completes',()=>{const s=setup();const a=s.api.begin('a'),b=s.api.begin('b');s.advance(180);a();assert.equal(s.notice.hidden,false);b();assert.equal(s.notice.hidden,true);});
test('loading messages respect the five supported languages',()=>{const s=setup();for(const [lang,expected] of [['es','Procesando…'],['en','Processing…'],['fr','Traitement…'],['de','Wird verarbeitet…'],['pt','Processando…']]){s.root.lang=lang;assert.equal(s.api.label(1),expected);}});
