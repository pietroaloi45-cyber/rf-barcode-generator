/* App event integration with a small DOM double and a real native Canvas.
   This verifies behavior and print structure; it does not test browser layout. */
'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {HTMLCanvasElement}=require('./canvas.cjs');
const C=require('../docs/core.js'), bwipjs=require('../docs/vendor/bwip-js-min.js');
class Element {
  constructor(tag='div'){this.tagName=tag;this.children=[];this.events={};this.value='';this.textContent='';this.hidden=false;this.disabled=false;this.style={};this.dataset={};this.attributes={};}
  append(...items){this.children.push(...items);} replaceChildren(...items){this.children=[...items];}
  add(option){this.append(option);if(this.children.length===1)this.value=option.value;}
  addEventListener(name,fn){(this.events[name]??=[]).push(fn);}
  emit(name){for(const fn of this.events[name]||[])fn({});}
  click(){if(!this.disabled)this.emit('click');} focus(){} remove(){}
  setAttribute(key,value){this.attributes[key]=value;} removeAttribute(key){delete this[key];delete this.attributes[key];}
  querySelectorAll(tag){const out=[];for(const n of this.children){if(n.tagName===tag)out.push(n);if(n.querySelectorAll)out.push(...n.querySelectorAll(tag));}out.item=i=>out[i];return out;}
  decode(){return Promise.resolve();} showModal(){this.open=true;} close(){this.open=false;}
}
const localMode = process.env.RF_TEST_LOCAL === '1';
const html=fs.readFileSync(path.resolve(__dirname,localMode?'../AVVIA.html':'../docs/index.html'),'utf8'), nodes={};
// A classic inline script can only use elements parsed before its position.
// Previously the DOM double incorrectly supplied elements appearing later.
const scriptTags = localMode ? [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)] : [];
const parsedHTML = localMode ? html.slice(0,scriptTags.at(-1).index) : html;
for(const match of parsedHTML.matchAll(/<([a-z]+)\b[^>]*\bid="([^"]+)"[^>]*>/g)){nodes[match[2]]=new Element(match[1]);nodes[match[2]].hidden=/\bhidden\b/.test(match[0]);nodes[match[2]].disabled=/\bdisabled\b/.test(match[0]);}
const radios=['sequence','lines'].map(value=>Object.assign(new Element('input'),{value,checked:value==='sequence'}));
const controls=['TAB','CR','LF'].map(value=>Object.assign(new Element('button'),{dataset:{control:value}}));
const windowEvents={}, outgoing=[], prints=[], downloads=[];
const doc={body:new Element('body'),getElementById:id=>nodes[id],createElement:tag=>{
  if(tag==='canvas')return new HTMLCanvasElement(); const e=new Element(tag);if(tag==='a')e.click=()=>downloads.push({href:e.href,download:e.download});return e;
}, querySelectorAll:s=>s==='input[name=mode]'?radios:s==='[data-control]'?controls:[],querySelector:s=>s==='input[name=mode]:checked'?radios.find(r=>r.checked):s==='input[value=sequence]'?radios[0]:null};
const fakeWindow={isSecureContext:false,addEventListener:(name,fn)=>windowEvents[name]=fn,print:()=>prints.push(nodes['print-root'].children.map(card=>({description:card.children.find(n=>n.className==='print-description')?.textContent,value:card.children.find(n=>n.className==='print-value')?.textContent,image:card.children.find(n=>n.tagName==='img')?.src})))};
const sandbox={RFCore:C,bwipjs,document:doc,window:fakeWindow,navigator:{userAgent:'test'},Option:class extends Element{constructor(text,value){super('option');this.textContent=text;this.value=value;}},setTimeout:()=>1,clearTimeout:()=>{},atob,Uint8Array,Blob,File,URL:{createObjectURL:()=> 'blob:fake',revokeObjectURL:()=>{}},fetch:(...args)=>outgoing.push(args),XMLHttpRequest:()=>outgoing.push('xhr'),WebSocket:()=>outgoing.push('ws')};
const localScripts = localMode ? scriptTags.map(m=>m[1]) : [];
const appCode = localMode ? localScripts.at(-1) : fs.readFileSync(path.resolve(__dirname,'../docs/app.js'),'utf8');
vm.runInNewContext(appCode,sandbox);
const results=[];
function check(name,fn){fn();results.push({name,pass:true});}
function set(id,value){nodes[id].value=value;nodes[id].emit('input');}
function firstValue(value){const input=nodes.parts.querySelectorAll('input')[0];input.value=value;input.emit('input');}
function click(id){nodes[id].click();}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
  firstValue('FAKE-A'); controls[0].click(); click('add-text'); const input=nodes.parts.querySelectorAll('input')[1];input.value='FAKE-B';input.emit('input');controls[1].click();controls[2].click();set('description','Prova fittizia');click('generate');
  check('editor preserves exact final controls',()=>assert.equal(nodes['barcode-value'].textContent,'FAKE-A⟦TAB⟧FAKE-B⟦CR⟧⟦LF⟧'));
  check('actual browser canvas generated a PNG',()=>assert.match(nodes['barcode-image'].src,/^data:image\/png;base64,/));
  click('export');await flush();check('PNG export uses local blob and generic filename',()=>assert.deepEqual(downloads,[{href:'blob:fake',download:'barcode-code128.png'}]));
  click('fullscreen');check('fullscreen fallback opens dialog',()=>assert.equal(nodes['fullscreen-dialog'].open,true));click('close-fullscreen');check('closing removes fullscreen image',()=>assert.equal(nodes['fullscreen-image'].src,undefined));
  click('add-sheet');check('add to A4',()=>assert.equal(nodes['sheet-count'].textContent,1));
  click('print-one');await flush();check('single print structure and controls',()=>{assert.equal(prints.at(-1).length,1);assert.equal(prints.at(-1)[0].value,'FAKE-A⟦TAB⟧FAKE-B⟦CR⟧⟦LF⟧');});windowEvents.afterprint();
  set('format','code39');click('generate');check('incompatible controls produce visible error',()=>{assert.equal(nodes.error.hidden,false);assert.equal(nodes['add-sheet'].disabled,true);});
  click('clear-all');check('clear removes input, results, images and print data',()=>{assert.equal(nodes['sheet-count'].textContent,0);assert.equal(nodes['barcode-image'].src,undefined);assert.equal(nodes['barcode-value'].textContent,'');assert.equal(nodes['print-root'].children.length,0);assert.equal(nodes.description.value,'');});
  radios[0].checked=false;radios[1].checked=true;radios[1].emit('change');set('lines','FAKE-001\nFAKE-002\n\n  FAKE-003  ');set('description','<img src=x onerror=alert(1)>');click('generate');
  check('batch ignores empty lines and preserves spaces',()=>{assert.equal(nodes['result-select'].children.length,3);assert.equal(nodes['result-select'].children[2].textContent,'3.   FAKE-003  ');});
  click('add-all');check('batch added to A4',()=>assert.equal(nodes['sheet-count'].textContent,3));
  const desc=nodes['sheet-items'].querySelectorAll('input')[1];desc.value='Seconda etichetta';desc.emit('input');click('print-sheet');await flush();
  check('multiple print structure and editable descriptions',()=>{assert.equal(prints.at(-1).length,3);assert.equal(prints.at(-1)[1].description,'Seconda etichetta');assert.equal(prints.at(-1)[0].description,'<img src=x onerror=alert(1)>');});windowEvents.afterprint();
  nodes['sheet-items'].querySelectorAll('button')[0].click();check('remove from sheet',()=>assert.equal(nodes['sheet-count'].textContent,2));
  set('description','Changed');nodes['result-select'].value='1';nodes['result-select'].emit('change');check('stale selection cannot re-enable export',()=>assert.equal(nodes.export.disabled,true));
  windowEvents.pagehide();check('navigation clears session',()=>{assert.equal(nodes['sheet-count'].textContent,0);assert.equal(nodes.lines.value,'');assert.equal(nodes['result-select'].children.length,0);});
  check('no outgoing calls during exercised operations',()=>assert.equal(outgoing.length,0));
  const report={scope:(localMode?'AVVIA.html: ':'')+'DOM double + native Canvas; not a browser rendering test',total:results.length,passed:results.length,results};fs.mkdirSync(path.resolve(__dirname,'../.test-output'),{recursive:true});fs.writeFileSync(path.resolve(__dirname,localMode?'../.test-output/app-flow-local.json':'../.test-output/app-flow.json'),JSON.stringify(report,null,2));console.log({mode:localMode?'local HTML':'web',total:results.length,passed:results.length});
})().catch(error=>{console.error(error);process.exitCode=1;});
