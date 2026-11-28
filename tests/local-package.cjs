/* Validate the actual self-contained file. No browser rendering is simulated. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const {HTMLCanvasElement}=require('./canvas.cjs'),{PNG}=require('pngjs');
const z=require(process.env.RF_ZXING_PATH||'@zxing/library/umd/index.js');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'AVVIA.html'),'utf8'),results=[];
function test(name,fn){fn();results.push({name,pass:true});}
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const csp=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
test('exactly 3 inline scripts',()=>assert.equal(scripts.length,3));
test('classic inline scripts run after the complete UI markup',()=>{
  const tags=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(tags[0].index>html.indexOf('</head>'));
  assert.ok(tags[0].index>html.indexOf('id="print-root"'));
  for(const id of ['format','parts','generate','offline-status','fullscreen-dialog'])assert.ok(html.indexOf('id="'+id+'"')<tags[2].index,id);
});
for(let i=0;i<scripts.length;i++)test('CSP digest for script '+i,()=>assert.ok(csp.includes("'sha256-"+crypto.createHash('sha256').update(scripts[i]).digest('base64')+"'")));
test('no external script, stylesheet, image or manifest',()=>{for(const m of html.matchAll(/<(?:script|link|img)\b[^>]*\b(?:src|href)="([^"]+)"/g))assert.ok(m[1].startsWith('data:'),m[1]);});
test('outgoing connections and workers forbidden',()=>{assert.ok(csp.includes("connect-src 'none'"));assert.ok(csp.includes("worker-src 'none'"));});
test('no dynamic script or eval permission',()=>assert.doesNotMatch(csp,/unsafe-eval|script-src[^;]*unsafe-inline/));
test('V1 browser library copied exactly',()=>assert.equal(scripts[0],'\n'+fs.readFileSync(path.join(root,'docs/vendor/bwip-js-min.js'),'utf8')+'\n'));
test('V1 barcode logic copied exactly',()=>assert.equal(scripts[1],'\n'+fs.readFileSync(path.join(root,'docs/core.js'),'utf8')+'\n'));
test('V1 UI logic preserved except local offline label',()=>{const source=fs.readFileSync(path.join(root,'docs/app.js'),'utf8');const boundary=source.indexOf("  if ('serviceWorker' in navigator && window.isSecureContext) {");assert.ok(scripts[2].startsWith('\n'+source.slice(0,boundary)));assert.doesNotMatch(scripts[2],/serviceWorker\.register/);});
test('CSS preserved exactly',()=>assert.equal(html.match(/<style>([\s\S]*?)<\/style>/)[1],fs.readFileSync(path.join(root,'docs/styles.css'),'utf8')));
test('global spellcheck disabled for local inputs',()=>assert.match(html,/<html[^>]+spellcheck="false"/));
test('no permanent storage or transport APIs in app',()=>assert.doesNotMatch(scripts[2],/localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource/));
test('library has no eval or Function constructor requirement',()=>assert.doesNotMatch(scripts[0],/\beval\s*\(|new\s+Function\s*\(/));
test('library has no browser storage or outgoing transport APIs',()=>assert.doesNotMatch(scripts[0],/localStorage|sessionStorage|indexedDB|XMLHttpRequest|sendBeacon|WebSocket|EventSource/));
const context={TextEncoder,TextDecoder,Uint8Array,Uint8ClampedArray,atob,btoa,console};vm.createContext(context);vm.runInContext(scripts[0],context);vm.runInContext(scripts[1],context);
const values=[['code128','FAKE\tA\r\n'],['code39','TEST-39'],['code39ext','Fake\tA\r\n'],['ean13','590123412345'],['ean8','9638507'],['interleaved2of5','00123456'],['qrcode','FAKE\tA\r\n']];
for(const [format,value]of values)test('local artifact independent decode '+format,()=>{
  const canvas=new HTMLCanvasElement(),opts=context.RFCore.options(format,value);context.bwipjs.toCanvas(canvas,opts);
  const buf=Buffer.from(canvas.toDataURL().split(',')[1],'base64');const png=PNG.sync.read(buf),lum=new Uint8ClampedArray(png.width*png.height);
  for(let i=0;i<lum.length;i++)lum[i]=(png.data[i*4]*306+png.data[i*4+1]*601+png.data[i*4+2]*117)>>10;
  const bitmap=new z.BinaryBitmap(new z.HybridBinarizer(new z.RGBLuminanceSource(lum,png.width,png.height)));
  const names={code128:'CODE_128',code39:'CODE_39',ean13:'EAN_13',ean8:'EAN_8',interleaved2of5:'ITF',qrcode:'QR_CODE'};
  const hints=new Map([[z.DecodeHintType.POSSIBLE_FORMATS,[z.BarcodeFormat[names[format]]]],[z.DecodeHintType.TRY_HARDER,true]]);
  let actual;if(format==='code39ext')actual=new z.Code39Reader(false,true).decode(bitmap).getText();else actual=new z.MultiFormatReader().decode(bitmap,hints).getText();assert.equal(actual,opts.text);
});
const report={scope:'AVVIA.html static/VM/Canvas verification; not a real browser test',date:new Date().toISOString(),total:results.length,passed:results.length,results};
fs.mkdirSync(path.join(root,'.test-output'),{recursive:true});fs.writeFileSync(path.join(root,'.test-output/local-package.json'),JSON.stringify(report,null,2));console.log({total:results.length,passed:results.length});
