(function () {
  'use strict';
  const C = RFCore, $ = id => document.getElementById(id);
  let parts = [{ type: 'text', value: '' }], generated = [], sheet = [], selected = 0, dirty = true, noticeTimer;
  const el = (tag, cls, content) => { const n = document.createElement(tag); if (cls) n.className = cls; if (content !== undefined) n.textContent = content; return n; };
  for (const [key, value] of Object.entries(C.formats)) $('format').add(new Option(value.name, key));
  const mode = () => document.querySelector('input[name=mode]:checked').value;
  const rawValues = () => mode() === 'sequence' ? [C.compose(parts)] : $('lines').value.split(/\r\n|\r|\n/).filter(v => v !== '');
  function notice(text) { clearTimeout(noticeTimer); $('notice').textContent = text; $('notice').hidden = false; noticeTimer = setTimeout(() => { $('notice').hidden = true; }, 4000); }
  function updateContent() {
    dirty = true;
    $('format-hint').textContent = C.formats[$('format').value].hint;
    const values = rawValues();
    $('payload-preview').textContent = values.some(v => v.length) ? values.map(C.visible).join('\n') : 'Nessun valore inserito';
    $('error').hidden = true;
    $('stale-message').hidden = !generated.length;
    for (const id of ['fullscreen','export','print-one','add-sheet','add-all']) $(id).disabled = true;
  }
  function renderParts() {
    $('parts').replaceChildren();
    parts.forEach((part, index) => {
      const row = el('div', 'part'); row.append(el('span', 'part-label', String(index + 1)));
      if (part.type === 'text') {
        const input = el('input'); input.type = 'text'; input.value = part.value; input.placeholder = 'Inserisci un valore'; input.autocomplete = 'off'; input.spellcheck = false; input.setAttribute('aria-label', 'Valore ' + (index + 1));
        input.addEventListener('input', () => { part.value = input.value; updateContent(); }); row.append(input);
      } else row.append(el('span', 'control-pill', part.type === 'CR' ? 'CR · INVIO · ASCII 13' : part.type + ' · ASCII ' + C.controls[part.type].charCodeAt(0)));
      const remove = el('button', 'remove', '×'); remove.type = 'button'; remove.setAttribute('aria-label', 'Rimuovi elemento ' + (index + 1));
      remove.addEventListener('click', () => { parts.splice(index, 1); renderParts(); updateContent(); }); row.append(remove); $('parts').append(row);
    });
  }
  function current() { return generated[selected]; }
  function showCurrent() {
    const item = current(); if (!item) return;
    $('empty-preview').hidden = true; $('generated-preview').hidden = false;
    $('barcode-image').src = item.png; $('barcode-value').textContent = C.visible(item.value); $('barcode-description').textContent = item.description;
    $('result-format').textContent = C.formats[item.format].name;
    $('stale-message').hidden = !dirty;
    for (const id of ['fullscreen','export','print-one','add-sheet','add-all']) $(id).disabled = dirty;
  }
  function renderSheet() {
    $('sheet-count').textContent = sheet.length; $('sheet-empty').hidden = sheet.length > 0; $('print-sheet').disabled = sheet.length === 0; $('sheet-items').replaceChildren();
    sheet.forEach((item, index) => {
      const row = el('div', 'sheet-item'), image = el('img'), body = el('div'); image.src = item.png; image.alt = C.formats[item.format].name; row.append(image);
      body.append(el('p', '', C.formats[item.format].name + ' · ' + C.visible(item.value)));
      const label = el('label', '', 'Descrizione facoltativa'), input = el('input'); input.type = 'text'; input.maxLength = 160; input.autocomplete = 'off'; input.value = item.description; input.id = 'sheet-description-' + index; label.htmlFor = input.id;
      input.addEventListener('input', () => { item.description = input.value; }); body.append(label, input); row.append(body);
      const remove = el('button', 'remove', '×'); remove.type = 'button'; remove.setAttribute('aria-label', 'Rimuovi barcode ' + (index + 1) + ' dal foglio'); remove.addEventListener('click', () => { sheet.splice(index, 1); renderSheet(); }); row.append(remove); $('sheet-items').append(row);
    });
  }
  function addToSheet(items) {
    if (sheet.length + items.length > 100) { notice('Il foglio può contenere al massimo 100 barcode.'); return; }
    sheet.push(...items.map(item => ({ ...item }))); renderSheet(); notice(items.length === 1 ? 'Barcode aggiunto al foglio A4.' : items.length + ' barcode aggiunti al foglio A4.');
  }
  function preparePrint(items) {
    $('print-root').replaceChildren();
    for (const item of items) {
      const card = el('article', 'print-card'), image = el('img'); image.src = item.png; image.alt = 'Barcode'; image.style.width = item.printWidth + 'mm';
      if (item.description) card.append(el('p', 'print-description', item.description));
      card.append(image, el('p', 'print-value', C.visible(item.value)), el('p', 'print-format', C.formats[item.format].name)); $('print-root').append(card);
    }
  }
  async function print(items) {
    preparePrint(items);
    await Promise.all(Array.from($('print-root').querySelectorAll('img'), i => i.decode()));
    window.print();
  }
  $('generate').addEventListener('click', () => {
    try {
      const values = rawValues(); if (!values.length) throw new Error('Inserisci almeno un valore.');
      if (values.length > 100) throw new Error('Genera al massimo 100 barcode alla volta.');
      const format = $('format').value;
      const next = values.map((raw, index) => {
        try {
          const opts = C.options(format, raw), canvas = el('canvas'); bwipjs.toCanvas(canvas, opts);
          return { format, value: opts.text, description: $('description').value, png: canvas.toDataURL('image/png'), printWidth: C.printWidth(format, canvas.width) };
        } catch (error) { throw new Error((values.length > 1 ? 'Riga ' + (index + 1) + ': ' : '') + error.message); }
      });
      generated = next; selected = 0; dirty = false; $('result-select').replaceChildren();
      generated.forEach((item, i) => $('result-select').add(new Option((i + 1) + '. ' + C.visible(item.value), String(i))));
      $('results').hidden = generated.length < 2; $('error').hidden = true; showCurrent();
    } catch (error) { $('error').textContent = error.message || 'Impossibile generare il barcode. Controlla il contenuto.'; $('error').hidden = false; }
  });
  $('add-text').addEventListener('click', () => { parts.push({ type: 'text', value: '' }); renderParts(); updateContent(); $('parts').querySelectorAll('input').item(parts.filter(p => p.type === 'text').length - 1)?.focus(); });
  for (const b of document.querySelectorAll('[data-control]')) b.addEventListener('click', () => { parts.push({ type: b.dataset.control }); renderParts(); updateContent(); });
  for (const radio of document.querySelectorAll('input[name=mode]')) radio.addEventListener('change', () => { $('sequence-editor').hidden = mode() !== 'sequence'; $('lines-editor').hidden = mode() !== 'lines'; updateContent(); });
  for (const id of ['format','lines','description']) $(id).addEventListener('input', updateContent);
  $('result-select').addEventListener('change', () => { selected = Number($('result-select').value); showCurrent(); });
  $('add-sheet').addEventListener('click', () => addToSheet([current()])); $('add-all').addEventListener('click', () => addToSheet(generated));
  $('print-one').addEventListener('click', () => print([current()]).catch(() => notice('Impossibile aprire la stampa. Riprova.')));
  $('print-sheet').addEventListener('click', () => print(sheet).catch(() => notice('Impossibile aprire la stampa. Riprova.')));
  window.addEventListener('beforeprint', () => { if (!$('print-root').children.length) preparePrint(sheet.length ? sheet : current() ? [current()] : []); });
  window.addEventListener('afterprint', () => $('print-root').replaceChildren());
  $('export').addEventListener('click', async () => {
    const item = current(), filename = 'barcode-' + item.format + '.png';
    try {
      const data = atob(item.png.split(',')[1]), bytes = Uint8Array.from(data, c => c.charCodeAt(0)), blob = new Blob([bytes], { type: 'image/png' }), file = new File([blob], filename, { type: 'image/png' });
      if (/iPhone|iPad|iPod/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'Barcode RF' }); return; }
      const url = URL.createObjectURL(blob), a = el('a'); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { if (error.name !== 'AbortError') notice('Esportazione non disponibile in questo browser. Prova la stampa.'); }
  });
  $('fullscreen').addEventListener('click', () => { $('fullscreen-image').src = current().png; $('fullscreen-value').textContent = C.visible(current().value); $('fullscreen-dialog').showModal(); if ($('fullscreen-dialog').requestFullscreen) $('fullscreen-dialog').requestFullscreen().catch(() => {}); });
  function closeFullscreen() { if ($('fullscreen-dialog').open) $('fullscreen-dialog').close(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); $('fullscreen-image').removeAttribute('src'); $('fullscreen-value').textContent = ''; }
  $('close-fullscreen').addEventListener('click', closeFullscreen); $('fullscreen-dialog').addEventListener('cancel', closeFullscreen);
  function clearData() {
    closeFullscreen(); parts = [{ type: 'text', value: '' }]; generated = []; sheet = []; selected = 0; $('description').value = ''; $('lines').value = ''; $('format').value = 'code128'; document.querySelector('input[value=sequence]').checked = true; $('sequence-editor').hidden = false; $('lines-editor').hidden = true;
    for (const id of ['barcode-image','fullscreen-image']) $(id).removeAttribute('src');
    for (const id of ['barcode-value','barcode-description','fullscreen-value']) $(id).textContent = '';
    $('generated-preview').hidden = true; $('empty-preview').hidden = false; $('results').hidden = true; $('result-select').replaceChildren(); $('result-format').textContent = 'ANTEPRIMA'; $('print-root').replaceChildren(); renderParts(); renderSheet(); updateContent();
  }
  $('clear-all').addEventListener('click', () => { clearData(); notice('Tutti i dati dell’app sono stati cancellati.'); });
  // Prevent session history / back-forward cache from reviving filled forms.
  window.addEventListener('pageshow', event => { if (event.persisted) clearData(); });
  window.addEventListener('pagehide', clearData);
  renderParts(); updateContent();
  if ('serviceWorker' in navigator && window.isSecureContext) {
    const offlineTimer = setTimeout(() => { $('offline-status').textContent = 'Preparazione offline non completata: verifica la connessione e riapri l’app.'; }, 20000);
    navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(() => { clearTimeout(offlineTimer); $('offline-status').textContent = 'App pronta offline'; }).catch(() => { clearTimeout(offlineTimer); $('offline-status').textContent = 'Offline non disponibile: riapri online per riprovare.'; });
  } else $('offline-status').textContent = 'Per la modalità offline serve HTTPS o localhost.';
})();
