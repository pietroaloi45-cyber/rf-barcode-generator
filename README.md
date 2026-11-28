# RF Barcode Generator

Web app personale in italiano per test RF: Code 128, Code 39, Code 39 Full ASCII, EAN-13, EAN-8, ITF e QR.

Concatena valori e caratteri TAB/CR/LF reali, genera uno o piu codici, visualizza a schermo intero, esporta PNG e stampa singoli codici o un foglio A4 temporaneo con descrizioni. PDF tramite la finestra di stampa del browser.

## Web e iPhone

L'indirizzo previsto per GitHub Pages e https://pietroaloi45-cyber.github.io/rf-barcode-generator/ .
Aprilo in Safari su iPhone, Condividi > Aggiungi alla schermata Home > Aggiungi (eventualmente Mostra altro). Attendi App pronta offline prima di scollegarti. Safari puo eliminare la cache: in quel caso riapri con connessione.

## Windows senza installazioni

Scarica il repository come ZIP, estrailo e apri AVVIA.html con Edge o Chrome. Il file contiene tutte le risorse, senza server o installazioni. Questa alternativa locale conserva l'avvio corretto dopo il markup della pagina. Non usa service worker.

## Dati e compatibilita

Elaborazione sul dispositivo. Nessun backend, database, account, pubblicita, CDN o tracciamento applicativo. Valori e foglio solo in memoria, cancellabili con Cancella tutti i dati. PNG, PDF e stampe esportati rimangono separati. La cache web contiene solo risorse statiche prefissate. Il provider hosting conserva i normali dati tecnici delle richieste dei file.

Code 39 Full ASCII richiede Extended sul lettore. TAB/CR/LF sono supportati da Code 128, Full ASCII e QR; il loro effetto sui campi dipende dal terminale. EAN aggiunge o verifica il checksum. ITF accetta un numero pari di cifre e non aggiunge zeri. Per la stampa usare A4, scala 100%, senza intestazioni e pie di pagina.

## Verifiche

Decodifica indipendente dei pixel tramite ZXing, controlli ASCII e validazione: 405 controlli. Flussi e cache testati con simulazioni, non equivalenti a un browser reale. La versione Windows corretta e stata collaudata dall'utente. Installazione e offline su iPhone e scansione su RF fisico restano da verificare.

## Sviluppo

Solo per sviluppatori, Node 24+: npm install, npm test, npm run test:local. npm start apre un server di anteprima. Nessuna di queste operazioni e richiesta per usare l'app.

Pubblicazione gratuita GitHub Pages: main, cartella /docs. Nessun servizio a pagamento necessario.

## Licenze

bwip-js 4.11.4 e BWIPP: MIT, bundle incluso in docs/vendor. Avvisi originali e SIL OFL conservati. Le altre dipendenze in package.json servono soltanto ai test. Vedi SECURITY.md.
