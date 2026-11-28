/* Independent pixel decoding: bwip-js produces PNG, ZXing reads pixels. */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const bwip = require(process.env.RF_BWIP_PATH || 'bwip-js');
const z = require(process.env.RF_ZXING_PATH || '@zxing/library/umd/index.js');
const { PNG } = require('pngjs');
const browserBwip = require('../docs/vendor/bwip-js-min.js');
const { HTMLCanvasElement } = require('./canvas.cjs');
const C = require('../docs/core.js');
const out = path.resolve(__dirname, '../.test-output'); fs.mkdirSync(out, { recursive: true });
const results = [];
const test = (name, fn) => { try { fn(); results.push({ name, pass:true }); } catch(e) { results.push({ name, pass:false, error:e.message }); } };
function bitmap(buffer) {
  const png = PNG.sync.read(buffer), lum = new Uint8ClampedArray(png.width * png.height);
  for (let i = 0; i < lum.length; i++) lum[i] = (png.data[i*4]*306 + png.data[i*4+1]*601 + png.data[i*4+2]*117) >> 10;
  return new z.BinaryBitmap(new z.HybridBinarizer(new z.RGBLuminanceSource(lum, png.width, png.height)));
}
function decode(buffer, format) {
  const image = bitmap(buffer);
  if (format === 'code39ext') return new z.Code39Reader(false, true).decode(image).getText();
  const reader = new z.MultiFormatReader();
  const formatNames={code128:'CODE_128',code39:'CODE_39',ean13:'EAN_13',ean8:'EAN_8',interleaved2of5:'ITF',qrcode:'QR_CODE'};
  const hints = new Map([[z.DecodeHintType.TRY_HARDER,true],[z.DecodeHintType.POSSIBLE_FORMATS,[z.BarcodeFormat[formatNames[format]]]],[z.DecodeHintType.ALLOWED_LENGTHS,[2,4,6,8,10,12,14,16,18,20]]]);
  return reader.decode(image,hints).getText();
}
(async () => {
  const cases = [
    ['code128', 'TEST-RF-001'], ['code39', 'TEST 39-.$/+%'], ['code39ext', 'Test-abc!'],
    ['ean13', '590123412345'], ['ean13', '5901234123457'], ['ean8','9638507'], ['ean8','96385074'],
    ['interleaved2of5', '001234567890'], ['qrcode', 'TEST-QR-001'], ['qrcode', 'Prova è € 漢字'],
    ['code128', 'A\tB\rC\n'], ['code39ext', 'A\tB\rC\n'], ['qrcode', 'A\tB\rC\n'],
    ['code128', '^009^013^010'], ['code39ext','^009'], ['qrcode','^009'],
    ['code128', '  TEST  '], ['code39', '  TEST  '], ['interleaved2of5','000000'], ['interleaved2of5','12'], ['interleaved2of5','1234']
  ];
  for (const format of ['code128','code39ext','qrcode']) {
    for (const control of ['\t','\r','\n']) for (const value of [control + 'TEST', 'A' + control + 'B', 'TEST' + control, control]) cases.push([format, value]);
    cases.push([format, 'A\r\n']);
  }
  for (let i=0; i<cases.length; i++) {
    const [format, raw] = cases[i];
    try {
      const opts = C.options(format,raw), png = await bwip.toBuffer(opts), actual = decode(png, format);
      assert.equal(actual,opts.text);
      fs.writeFileSync(path.join(out, String(i).padStart(3,'0')+'-'+format+'.png'), png);
      results.push({ name:'decode '+format+' '+C.visible(raw), pass:true, expectedAscii:Array.from(opts.text,c=>c.codePointAt(0)), actualAscii:Array.from(actual,c=>c.codePointAt(0)) });
      const canvas = new HTMLCanvasElement(); browserBwip.toCanvas(canvas,opts);
      const browserPNG = Buffer.from(canvas.toDataURL().split(',')[1],'base64');
      assert.equal(decode(browserPNG,format),opts.text);
      results.push({ name:'vendored canvas decode '+format+' '+C.visible(raw),pass:true });
    } catch(e) { results.push({name:'decode '+format+' '+C.visible(raw),pass:false,error:String(e)}); }
  }
  // All 128 ASCII characters, individually, independent of screen/print sizing.
  for (const format of ['code128','code39ext']) {
    for(let code=0;code<128;code++) {
      try { const raw='A'+String.fromCharCode(code)+'B'; assert.equal(decode(await bwip.toBuffer(C.options(format,raw)),format),raw); results.push({name:format+' ASCII '+code,pass:true}); }
      catch(e) { results.push({name:format+' ASCII '+code,pass:false,error:String(e)}); }
    }
  }
  const invalid = [ ['code128','è'], ['code39','abc'], ['code39','A*B'], ['code39','A\t'], ['code39ext','€'], ['ean13','123'], ['ean13','5901234123458'], ['ean13','59012341234A'], ['ean8','96385075'], ['ean8','9638507\r'], ['interleaved2of5','12345'], ['interleaved2of5','1'], ['interleaved2of5','1234AB'], ['interleaved2of5','123456\n'] ];
  for(const [format,value] of invalid) test('reject '+format+' '+C.visible(value),()=>assert.throws(()=>C.validate(format,value)));
  for(const format of Object.keys(C.formats)) test('reject empty '+format,()=>assert.throws(()=>C.validate(format,'')));
  test('compose preserves trailing TAB CR LF',()=>assert.equal(C.compose([{type:'text',value:'A'},{type:'TAB'},{type:'text',value:'B'},{type:'CR'},{type:'LF'}]), 'A\tB\r\n'));
  test('literal escapes are unchanged',()=>assert.equal(C.compose([{type:'text',value:'\\t\\r\\n^009'}]),'\\t\\r\\n^009'));
  test('no trim or uppercase conversion',()=>assert.equal(C.validate('code39ext',' abc '),' abc '));
  test('payload cap',()=>assert.throws(()=>C.validate('qrcode','a'.repeat(1001))));
  test('A4 rejects dense linear barcode',()=>assert.throws(()=>C.printWidth('code128',2200)));
  test('CSP forbids external scripts',()=>assert.match(fs.readFileSync(path.resolve(__dirname,'../docs/index.html'),'utf8'), /script-src 'self'/));
  const app = fs.readFileSync(path.resolve(__dirname,'../docs/app.js'),'utf8');
  test('no persistence / outgoing transport APIs in application',()=>assert.doesNotMatch(app,/localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|document\.cookie/));
  test('no application external URLs',()=>assert.doesNotMatch(app,/https?:\/\//));
  const vendor=fs.readFileSync(path.resolve(__dirname,'../docs/vendor/bwip-js-min.js'));
  const report={ date:new Date().toISOString(), generator:bwip.BWIPJS_VERSION,decoder:'@zxing/library 0.23.0', vendorSha256:crypto.createHash('sha256').update(vendor).digest('hex'),total:results.length,passed:results.filter(r=>r.pass).length,failed:results.filter(r=>!r.pass),results };
  fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({total:report.total,passed:report.passed,failed:report.failed},null,2));
  if(report.failed.length)process.exitCode=1;
})();
