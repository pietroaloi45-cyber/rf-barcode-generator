/* Service worker execution in a simulated Cache API. No browser/offline claim. */
'use strict';
const vm = require('node:vm'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const origin = 'https://test.invalid/rf-barcode-generator/', handlers = {}, entries = new Map();
let pending, response, network = 0, deleted = [], claims = 0, skips = 0;
const cache = {
  addAll: async assets => { for (const asset of assets) { const file = asset === './' ? 'index.html' : asset.slice(2); entries.set(new URL(asset,origin).href, fs.readFileSync(path.resolve(__dirname,'../docs',file))); } },
  match: async request => entries.get(typeof request==='string'?request:request.url)
};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../docs/sw.js'),'utf8'), {
  URL, Set, Promise,
  self: { registration:{scope:origin}, addEventListener:(name,fn)=>handlers[name]=fn, skipWaiting:async()=>skips++,clients:{claim:async()=>claims++} },
  caches:{open:async()=>cache, keys:async()=>['rf-barcode-v0','other-app'],delete:async key=>{deleted.push(key);return true;}},
  fetch:async()=>{network++;throw new Error('offline');}
});
(async()=>{
  handlers.install({waitUntil:p=>pending=p}); await pending; assert.equal(entries.size,11); assert.equal(skips,1);
  handlers.activate({waitUntil:p=>pending=p}); await pending; assert.deepEqual(deleted,['rf-barcode-v0']); assert.equal(claims,1);
  for(const url of entries.keys()) {
    response=undefined; handlers.fetch({request:{method:'GET',url},respondWith:p=>response=p}); assert.ok(await response);
  }
  assert.equal(network,0);
  for(const [method,url] of [['GET',origin+'?value=FAKE'],['POST',origin],['GET','https://external.invalid/FAKE'],['GET',origin+'barcode-FAKE.png']]) {
    response=undefined; handlers.fetch({request:{method,url},respondWith:p=>response=p}); assert.equal(response,undefined);
  }
  const report={scope:'Simulated Cache API, not a browser',passed:20,assets:entries.size,networkFallbacks:network,valuesCached:false};
  fs.mkdirSync(path.resolve(__dirname,'../.test-output'),{recursive:true}); fs.writeFileSync(path.resolve(__dirname,'../.test-output/offline.json'),JSON.stringify(report,null,2)); console.log(report);
})().catch(error=>{console.error(error);process.exitCode=1;});
