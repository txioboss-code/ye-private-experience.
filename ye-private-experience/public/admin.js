(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const status = $('#admin-status');
  const panel = $('#guest-panel');
  const body = $('#guest-list');
  let guests = [];
  let invitees = [];
  let cameraStream = null;

  const normalise = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase('pt');
  function setStatus(message, kind = '') { status.textContent = message; status.className = `admin-status ${kind}`.trim(); }
  function cell(text) { const td = document.createElement('td'); td.textContent = text; return td; }
  function button(text, className, action) { const el = document.createElement('button'); el.type = 'button'; el.className = className; el.textContent = text; el.addEventListener('click', action); return el; }
  async function request(url, options = {}) {
    const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}) }, ...options });
    const data = await response.json();
    if (response.status === 401) { window.location.assign('/host-login.html'); throw new Error('Sessão expirada.'); }
    if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a operação.');
    return data;
  }
  async function loadGuests() {
    $('#refresh-button').disabled = true; setStatus('A atualizar a lista privada…');
    try {
      const [guestData, rosterData] = await Promise.all([request('/api/guests'), request('/api/roster')]);
      guests = Array.isArray(guestData.guests) ? guestData.guests : [];
      invitees = Array.isArray(rosterData.names) ? rosterData.names : [];
      $('#invite-roster').value = invitees.join('\n');
      render(); setStatus('Dados privados atualizados.', 'success');
    } catch (error) { panel.hidden = true; setStatus(error.message, 'error'); }
    finally { $('#refresh-button').disabled = false; }
  }
  function pendingNames() {
    const answered = new Set(guests.map((guest) => normalise(guest.name)));
    return invitees.filter((name) => !answered.has(normalise(name)));
  }
  function visibleGuests() {
    const term = normalise($('#guest-search').value);
    const response = $('#attendance-filter').value;
    return guests.filter((guest) => (!term || normalise(guest.name).includes(term)) && (response === 'all' || (response === 'yes') === guest.attending));
  }
  function render() {
    const yes = guests.filter((guest) => guest.attending);
    const no = guests.filter((guest) => !guest.attending);
    const companions = yes.reduce((sum, guest) => sum + Number(guest.companions || 0), 0);
    $('#total-count').textContent = String(guests.length); $('#yes-count').textContent = String(yes.length); $('#no-count').textContent = String(no.length);
    $('#headcount-count').textContent = String(yes.length + companions); $('#companion-count').textContent = String(companions);
    $('#pending-count').textContent = String(pendingNames().length); $('#checked-in-count').textContent = String(yes.filter((guest) => guest.checked_in).length);
    body.replaceChildren(); const list = visibleGuests(); list.forEach((guest) => body.append(buildRow(guest)));
    $('#empty-state').hidden = list.length > 0; $('#result-count').textContent = `${list.length} ${list.length === 1 ? 'resultado' : 'resultados'}`;
    $('#export-button').disabled = guests.length === 0;
    $('#updated-at').textContent = `Atualizado às ${new Intl.DateTimeFormat('pt-PT', { timeZone: 'Africa/Luanda', hour: '2-digit', minute: '2-digit' }).format(new Date())}`;
    panel.hidden = false;
  }
  function buildRow(guest) {
    const row = document.createElement('tr');
    const nameCell = cell(guest.name);
    const response = document.createElement('td'); const badge = document.createElement('span'); badge.className = `attendance${guest.attending ? '' : ' no'}`;
    const dot = document.createElement('i'); const label = document.createElement('span'); label.textContent = guest.attending ? 'Vai' : 'Não vai'; badge.append(dot, label); response.append(badge);
    const received = cell(new Intl.DateTimeFormat('pt-PT', { timeZone: 'Africa/Luanda', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(guest.created_at)));
    const companions = cell(guest.attending ? String(guest.companions || 0) : '—');
    const check = cell(guest.attending ? (guest.checked_in ? 'ENTROU' : 'POR CHEGAR') : '—'); check.className = guest.checked_in ? 'checked-in' : '';
    const ops = document.createElement('td'); ops.className = 'guest-actions';
    ops.append(button('COPIAR LEMBRETE', 'admin-action', () => copyMessage(guest.attending ? 'confirmed' : 'pending', guest.name)));
    if (guest.attending) ops.append(button(guest.checked_in ? 'JÁ ENTROU' : 'CHECK-IN', `admin-action${guest.checked_in ? '' : ' primary'}`, async () => { if (!guest.checked_in) await checkin(guest.id.split('/')[1].replace('.json', '')); }));
    row.append(nameCell, response, companions, received, check, ops); return row;
  }
  async function checkin(code) {
    try { const data = await request('/api/guests', { method: 'POST', body: JSON.stringify({ action: 'checkin', code }) }); setStatus(data.alreadyCheckedIn ? `${data.name} já tinha entrada confirmada.` : `Entrada confirmada: ${data.name} · ${data.companions} acompanhante(s).`, data.alreadyCheckedIn ? '' : 'success'); await loadGuests(); }
    catch (error) { setStatus(error.message, 'error'); }
  }
  function searchCheckin() {
    const term = normalise($('#checkin-search').value);
    const result = $('#checkin-result'); result.replaceChildren();
    if (term.length < 2) { result.textContent = 'Escreve pelo menos 2 caracteres.'; return; }
    const matches = guests.filter((guest) => guest.attending && normalise(guest.name).includes(term));
    if (matches.length !== 1) { result.textContent = matches.length ? `${matches.length} resultados. Escreve mais letras para identificar uma pessoa.` : 'Não encontrámos uma presença confirmada com esse nome.'; return; }
    const guest = matches[0]; const summary = document.createElement('p'); summary.textContent = `${guest.name} · ${guest.companions || 0} acompanhante(s) · ${guest.checked_in ? 'já entrou' : 'por chegar'}`; result.append(summary);
    if (!guest.checked_in) result.append(button('CONFIRMAR ENTRADA', 'admin-action primary', () => checkin(guest.id.split('/')[1].replace('.json', ''))));
  }
  async function startScanner() {
    const output = $('#checkin-result'); output.textContent = '';
    if (!('BarcodeDetector' in window)) { output.textContent = 'Este browser não suporta leitura de QR. Usa a pesquisa por nome.'; return; }
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      const video = $('#qr-video'); video.srcObject = cameraStream; video.hidden = false; $('#stop-scanner').hidden = false;
      await video.play(); const detector = new BarcodeDetector({ formats: ['qr_code'] });
      const scan = async () => {
        if (!cameraStream) return;
        try {
          const codes = await detector.detect(video);
          if (codes.length) {
            let code = codes[0].rawValue;
            try { code = new URL(code).searchParams.get('code') || code; } catch { /* The ticket QR can contain the raw UUID. */ }
            if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(code)) { stopScanner(); await checkin(code); return; }
            output.textContent = 'Este QR não pertence a um convite YE.';
          }
        } catch { /* Continue scanning while the camera is active. */ }
        if (cameraStream) requestAnimationFrame(scan);
      };
      requestAnimationFrame(scan);
    } catch { output.textContent = 'Não foi possível abrir a câmara. Permite o acesso ou usa a pesquisa por nome.'; }
  }
  function stopScanner() { cameraStream?.getTracks().forEach((track) => track.stop()); cameraStream = null; $('#qr-video').srcObject = null; $('#qr-video').hidden = true; $('#stop-scanner').hidden = true; }
  async function copyMessage(type, name = '[nome]') {
    const message = type === 'pending'
      ? `Olá ${name}, as confirmações para YE terminam a 18 de dezembro. Consegues responder ao convite? Obrigado!`
      : `Olá ${name}, que bom que vais estar na YE Private Experience. 22 de dezembro, às 16:00, em Kilamba. Até breve!`;
    try { await navigator.clipboard.writeText(message); setStatus('Mensagem copiada. Envia manualmente pelo teu canal habitual.', 'success'); }
    catch { setStatus(message); }
  }
  function csvCell(value) { let text = String(value ?? ''); if (/^\s*[=+\-@]/.test(text)) text = `'${text}`; return `"${text.replace(/"/g, '""')}"`; }
  function exportCsv(filename, rows) {
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob(['\uFEFF' + rows.map((row) => row.map(csvCell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    link.download = filename; document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(link.href);
  }
  function guestRows(list) { return [['Nome', 'Resposta', 'Acompanhantes', 'Entrada', 'Recebida em'], ...list.map((guest) => [guest.name, guest.attending ? 'Vai' : 'Não vai', guest.attending ? guest.companions || 0 : 0, guest.checked_in ? 'Entrou' : 'Por chegar', new Intl.DateTimeFormat('pt-PT', { timeZone: 'Africa/Luanda', dateStyle: 'short', timeStyle: 'short' }).format(new Date(guest.created_at))])]; }
  async function saveRoster() {
    const names = $('#invite-roster').value.split(/\r?\n/).map((name) => name.trim()).filter(Boolean);
    try { const data = await request('/api/roster', { method: 'PUT', body: JSON.stringify({ names }) }); invitees = data.names || []; $('#invite-roster').value = invitees.join('\n'); render(); setStatus(`Lista prevista guardada: ${data.count} nomes.`, 'success'); }
    catch (error) { setStatus(error.message, 'error'); }
  }

  $('#refresh-button').addEventListener('click', loadGuests);
  $('#guest-search').addEventListener('input', render); $('#attendance-filter').addEventListener('change', render);
  $('#checkin-search-button').addEventListener('click', searchCheckin); $('#checkin-search').addEventListener('keydown', (event) => { if (event.key === 'Enter') searchCheckin(); });
  $('#start-scanner').addEventListener('click', startScanner); $('#stop-scanner').addEventListener('click', stopScanner);
  $('#save-roster').addEventListener('click', saveRoster);
  $('#reminder-pending').addEventListener('click', () => copyMessage('pending'));
  $('#reminder-confirmed').addEventListener('click', () => copyMessage('confirmed'));
  $('#export-going').addEventListener('click', () => exportCsv('YE-confirmados.csv', guestRows(guests.filter((guest) => guest.attending))));
  $('#export-declined').addEventListener('click', () => exportCsv('YE-nao-vao.csv', guestRows(guests.filter((guest) => !guest.attending))));
  $('#export-pending').addEventListener('click', () => exportCsv('YE-sem-resposta.csv', [['Nome', 'Estado'], ...pendingNames().map((name) => [name, 'Ainda não respondeu'])]));
  $('#export-backup').addEventListener('click', () => exportCsv('YE-backup-privado.csv', [...guestRows(guests), [], ['LISTA PREVISTA — AINDA SEM RESPOSTA'], ...pendingNames().map((name) => [name])]));
  $('#export-button').addEventListener('click', () => exportCsv('YE-respostas.csv', guestRows(guests)));
  loadGuests();
})();
