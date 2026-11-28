# Sicurezza

Verifica del 28/11/2026. Runtime: bwip-js 4.11.4 incluso localmente (BWIPP 2026-05-28). Nessuna dipendenza npm runtime esterna dichiarata. Hash SHA-256 del bundle: 7b0d2d1ca2f1cfcbb20383acc9f22991bd0c0aca6fd5b80828d37922cb0c1cd6.

Snyk non segnala vulnerabilita dirette note per questa versione: https://security.snyk.io/package/npm/bwip-js/4.11.4 . Le ricerche OSV del 28/11/2026 non hanno restituito avvisi per bwip-js, @zxing/library, pngjs, @napi-rs/canvas, ts-custom-error, @zxing/text-encoding e @napi-rs/canvas-win32-x64-msvc. Sono ricerche per pacchetto e non un audit completo dell'albero risolto o dei componenti nativi incorporati.

Solo test: @zxing/library 0.23.0 (Apache-2.0), pngjs 7.0.0 (MIT), @napi-rs/canvas 0.1.100 (MIT). Non vengono caricati dall'app. Non sono state cambiate le versioni collaudate.

Nessun dato inserito viene inviato da codice applicativo a servizi esterni o salvato in localStorage, sessionStorage, IndexedDB o cookie. La CSP web limita le risorse al sito; la versione locale blocca le connessioni della pagina. Queste protezioni non controllano estensioni del browser, salvataggi espliciti o il sistema operativo. Usare dati fittizi nei test.
