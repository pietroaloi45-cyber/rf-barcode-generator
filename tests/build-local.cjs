/* Build the Windows double-click edition from the unchanged V1 source.
   No runtime, installer, server or external resource is needed to open it. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, 'docs', name), 'utf8');
const sha = text => crypto.createHash('sha256').update(text, 'utf8').digest('base64');
const app = read('app.js');
const workerStart = app.indexOf("  if ('serviceWorker' in navigator && window.isSecureContext) {");
if (workerStart < 0 || !app.endsWith('})();\n') && !app.endsWith('})();')) throw Error('Unexpected V1 application shape');
const localApp = app.slice(0, workerStart) + "  $('offline-status').textContent = 'Modalità locale: utilizzabile senza Internet. Nessun dato salvato nell’app.';\n})();\n";
const scripts = [read('vendor/bwip-js-min.js'), read('core.js'), localApp].map(s => '\n' + s + '\n');
for (const s of scripts) if (/<\/script/i.test(s)) throw Error('Unexpected closing script tag in a source file');
const css = read('styles.css');
const icon = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(root, 'docs/icons/icon.svg')).toString('base64');
let html = read('index.html');
html = html.replace('<html lang="it">', '<html lang="it" spellcheck="false" autocorrect="off" autocapitalize="off">');
html = html.replace(/\s*<link rel="manifest"[^>]+>/, '').replace(/\s*<link rel="apple-touch-icon"[^>]+>/, '');
html = html.replaceAll('./icons/icon.svg', icon);
html = html.replace('<link rel="stylesheet" href="./styles.css">', () => '<style>' + css + '</style>');
const tags = ['./vendor/bwip-js-min.js', './core.js', './app.js'];
// Inline scripts do not honor defer. Place all three after the full UI markup,
// retaining dependency order: barcode library, RFCore, application startup.
tags.forEach(src => { const old = '<script defer src="' + src + '"></script>'; if (!html.includes(old)) throw Error('Missing script ' + src); html = html.replace(old, ''); });
if (!html.includes('</body>')) throw Error('Missing body closing tag');
html = html.replace('</body>', () => scripts.map(s => '<script>' + s + '</script>').join('\n') + '\n</body>');
const csp = "default-src 'none'; script-src " + scripts.map(s => "'sha256-" + sha(s) + "'").join(' ') + "; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; worker-src 'none'; font-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
html = html.replace(/<meta http-equiv="Content-Security-Policy" content="[^"]+">/, () => '<meta http-equiv="Content-Security-Policy" content="' + csp + '">');
fs.writeFileSync(path.join(root, 'AVVIA.html'), html, 'utf8');
console.log('AVVIA.html pronto: ' + Buffer.byteLength(html, 'utf8') + ' byte; 3 script con hash CSP; rete disabilitata dalla pagina.');
