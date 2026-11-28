/* RF Barcode Generator – pure functions, shared by UI and tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RFCore = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const formats = {
    code128: { name: 'Code 128', hint: 'ASCII 0–127. Supporta TAB, CR e LF.' },
    code39: { name: 'Code 39', hint: 'Solo A–Z, numeri, spazio e - . $ / + %. Nessun carattere di controllo.' },
    code39ext: { name: 'Code 39 Full ASCII', hint: 'ASCII 0–127. Sul lettore occorre abilitare Code 39 Full ASCII / Extended.' },
    ean13: { name: 'EAN-13', hint: '12 cifre per calcolare il controllo, oppure 13 con controllo valido.' },
    ean8: { name: 'EAN-8', hint: '7 cifre per calcolare il controllo, oppure 8 con controllo valido.' },
    interleaved2of5: { name: 'ITF', hint: 'Solo cifre, in numero pari. Nessuna cifra aggiunta automaticamente.' },
    qrcode: { name: 'QR Code', hint: 'Testo UTF-8. Supporta TAB, CR e LF.' }
  };
  const controls = Object.freeze({ TAB: '\t', CR: '\r', LF: '\n' });
  function visible(value) {
    return Array.from(value, c => c === '\t' ? '⟦TAB⟧' : c === '\r' ? '⟦CR⟧' : c === '\n' ? '⟦LF⟧' : c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127 ? '⟦' + c.charCodeAt(0) + '⟧' : c).join('');
  }
  function compose(parts) {
    return parts.map(p => p.type === 'text' ? p.value : controls[p.type] ?? '').join('');
  }
  function checkDigit(digits) {
    let sum = 0;
    for (let i = digits.length - 1, weight = 3; i >= 0; i--, weight = 4 - weight) sum += Number(digits[i]) * weight;
    return String((10 - sum % 10) % 10);
  }
  function validate(format, value) {
    if (!formats[format]) throw new Error('Formato non riconosciuto.');
    if (value.length === 0) throw new Error('Inserisci almeno un valore.');
    if (new TextEncoder().encode(value).length > 1000) throw new Error('Il contenuto supera 1.000 byte. Riduci il testo.');
    if (['code128', 'code39ext'].includes(format) && /[^\x00-\x7f]/.test(value)) throw new Error('Questo formato accetta solo caratteri ASCII da 0 a 127.');
    if (format === 'code39' && !/^[A-Z0-9 .$/+%\-]+$/.test(value)) throw new Error('Code 39: usa A–Z, numeri, spazio e - . $ / + %. Per minuscole o TAB/CR/LF scegli Full ASCII.');
    if (format === 'ean13' || format === 'ean8') {
      const length = format === 'ean13' ? 13 : 8;
      if (!/^\d+$/.test(value) || ![length - 1, length].includes(value.length)) throw new Error(formats[format].name + ': inserisci ' + (length - 1) + ' o ' + length + ' cifre.');
      if (value.length === length - 1) return value + checkDigit(value);
      if (value.at(-1) !== checkDigit(value.slice(0, -1))) throw new Error('Cifra di controllo ' + formats[format].name + ' non valida.');
    }
    if (format === 'interleaved2of5' && (!/^\d+$/.test(value) || value.length % 2)) throw new Error('ITF: inserisci un numero pari di cifre.');
    return value;
  }
  function options(format, value) {
    return { bcid: format, text: validate(format, value), scale: 3, height: 22, padding: 12, includetext: false, backgroundcolor: 'FFFFFF', barcolor: '000000', parse: false, parsefnc: false, ...(format === 'qrcode' ? { eclevel: 'M' } : {}) };
  }
  function printWidth(format, pixels) {
    const width = pixels / 3 * 0.254;
    if (width > 174) throw new Error('Barcode troppo largo per un foglio A4 leggibile. Riduci il contenuto o scegli QR Code.');
    return Math.max(format === 'qrcode' ? 35 : 50, width);
  }
  return { formats, controls, visible, compose, validate, options, printWidth, checkDigit };
});
