(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const status = $('#admin-status');
  const panel = $('#guest-panel');
  const body = $('#guest-list');
  let guests = [];

  function setStatus(message, kind = '') { status.textContent = message; status.className = `admin-status ${kind}`.trim(); }
  function cell(text) { const td = document.createElement('td'); td.textContent = text; return td; }
  function makeButton(text, className, action) { const button = document.createElement('button'); button.type = 'button'; button.className = className; button.textContent = text; button.addEventListener('click', action); return button; }
  function normalise(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt'); }
  function filteredGuests() {
    const query = normalise($('#guest-search').value.trim());
    const choice = $('#attendance-filter').value;
    return guests.filter((guest) => (!query || normalise(guest.name).includes(query)) && (choice === 'all' || (choice === 'yes') === guest.attending));
  }

  async function send(method, guest, payload) {
    const response = await fetch(`/api/guests?${new URLSearchParams({ id: guest.id })}`, { method, headers: { Accept: 'application/json', ...(payload ? { 'Content-Type': 'application/json' } : {}) }, credentials: 'same-origin', ...(payload ? { body: JSON.stringify(payload) } : {}) });
    const data = await response.json();
    if (response.status === 401) { window.location.assign('/host-login.html'); throw new Error('Sessão expirada.'); }
    if (!response.ok) throw new Error(data.error || 'Não foi possível guardar a alteração.');
    return data;
  }

  async function loadGuests() {
    const refresh = $('#refresh-button'); refresh.disabled = true; setStatus('A atualizar a lista privada…');
    try {
      const response = await fetch('/api/guests', { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
      const data = await response.json();
      if (response.status === 401) { window.location.assign('/host-login.html'); return; }
      if (!response.ok) throw new Error(data.error || 'Não foi possível carregar as respostas.');
      guests = Array.isArray(data.guests) ? data.guests : []; renderGuests(); setStatus('Lista privada atualizada.', 'success');
    } catch (error) { panel.hidden = true; setStatus(error.message, 'error'); }
    finally { refresh.disabled = false; }
  }

  function renderGuests() {
    const yes = guests.filter((g) => g.attending).length;
    const no = guests.length - yes;
    const companions = guests.reduce((sum, g) => sum + (g.attending ? Number(g.companions || 0) : 0), 0);
    $('#total-count').textContent = String(guests.length); $('#yes-count').textContent = String(yes); $('#no-count').textContent = String(no);
    $('#headcount-count').textContent = String(yes + companions); $('#companion-count').textContent = String(companions);
    body.replaceChildren(); const visible = filteredGuests(); visible.forEach((guest) => body.append(buildRow(guest)));
    $('#empty-state').hidden = visible.length > 0;
    $('#result-count').textContent = `${visible.length} ${visible.length === 1 ? 'resultado' : 'resultados'}`;
    $('#export-button').disabled = guests.length === 0;
    $('#updated-at').textContent = `Atualizado às ${new Intl.DateTimeFormat('pt-PT', { timeZone: 'Africa/Luanda', hour: '2-digit', minute: '2-digit' }).format(new Date())}`;
    panel.hidden = false;
  }

  function buildRow(guest) {
    const row = document.createElement('tr');
    const nameCell = document.createElement('td'); const nameText = document.createElement('span'); nameText.textContent = guest.name;
    const nameInput = document.createElement('input'); nameInput.value = guest.name; nameInput.maxLength = 80; nameInput.minLength = 2; nameInput.hidden = true; nameInput.setAttribute('aria-label', 'Nome do convidado'); nameCell.append(nameText, nameInput);
    const responseCell = document.createElement('td'); const responseText = document.createElement('span'); responseText.className = `attendance${guest.attending ? '' : ' no'}`;
    const dot = document.createElement('i'); const label = document.createElement('span'); label.textContent = guest.attending ? 'Vai' : 'Não vai'; responseText.append(dot, label);
    const responseSelect = document.createElement('select'); responseSelect.setAttribute('aria-label', 'Resposta'); responseSelect.hidden = true; [['yes', 'Vai'], ['no', 'Não vai']].forEach(([v, t]) => responseSelect.add(new Option(t, v))); responseSelect.value = guest.attending ? 'yes' : 'no'; responseCell.append(responseText, responseSelect);
    const companionsCell = document.createElement('td'); const companionsText = document.createElement('span'); companionsText.textContent = guest.attending ? String(guest.companions || 0) : '—';
    const companionsSelect = document.createElement('select'); companionsSelect.setAttribute('aria-label', 'Acompanhantes'); companionsSelect.hidden = true; ['0', '1', '2'].forEach((v) => companionsSelect.add(new Option(v, v))); companionsSelect.value = String(guest.companions || 0);
    responseSelect.addEventListener('change', () => { companionsSelect.disabled = responseSelect.value === 'no'; if (companionsSelect.disabled) companionsSelect.value = '0'; }); companionsCell.append(companionsText, companionsSelect);
    const received = cell(new Intl.DateTimeFormat('pt-PT', { timeZone: 'Africa/Luanda', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(guest.created_at)));
    const actions = document.createElement('td'); actions.className = 'guest-actions';
    const history = makeButton('HISTÓRICO', 'admin-action', () => {
      const note = document.createElement('tr'); const detail = document.createElement('td'); detail.colSpan = 5; detail.className = 'history-detail';
      const title = document.createElement('strong'); title.textContent = 'Histórico desta resposta'; detail.append(title);
      const records = Array.isArray(guest.history) ? guest.history : [];
      if (!records.length) { const p = document.createElement('p'); p.textContent = 'Sem alterações registadas.'; detail.append(p); }
      records.slice().reverse().forEach((item) => { const p = document.createElement('p'); const when = new Intl.DateTimeFormat('pt-PT', { timeZone: 'Africa/Luanda', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.at)); p.textContent = `${when} · ${item.changes?.length ? item.changes.join(', ') : 'Resposta editada'}`; detail.append(p); });
      note.append(detail); row.after(note); history.disabled = true;
    });
    const edit = makeButton('EDITAR', 'admin-action', () => { nameText.hidden = true; nameInput.hidden = false; responseText.hidden = true; responseSelect.hidden = false; companionsText.hidden = true; companionsSelect.hidden = false; edit.hidden = true; save.hidden = false; cancel.hidden = false; nameInput.focus(); });
    const save = makeButton('GUARDAR', 'admin-action primary', async () => { save.disabled = true; setStatus('A guardar a correção…'); try { await send('PATCH', guest, { name: nameInput.value.trim(), attending: responseSelect.value === 'yes', companions: Number(companionsSelect.value) }); await loadGuests(); } catch (error) { setStatus(error.message, 'error'); save.disabled = false; } }); save.hidden = true;
    const cancel = makeButton('CANCELAR', 'admin-action', () => renderGuests()); cancel.hidden = true;
    const remove = makeButton('REMOVER', 'admin-action danger', async () => { if (!window.confirm('Remover esta resposta? Esta ação não pode ser desfeita.')) return; remove.disabled = true; setStatus('A remover a resposta…'); try { await send('DELETE', guest); await loadGuests(); } catch (error) { setStatus(error.message, 'error'); remove.disabled = false; } });
    actions.append(history, edit, save, cancel, remove); row.append(nameCell, responseCell, companionsCell, received, actions); return row;
  }

  $('#refresh-button').addEventListener('click', loadGuests);
  $('#guest-search').addEventListener('input', renderGuests); $('#attendance-filter').addEventListener('change', renderGuests);
  $('#reminder-button').addEventListener('click', async () => {
    const message = 'Olá! Só a lembrar que as confirmações para a festa privada de YE terminam a 18 de dezembro. Consegues confirmar a tua presença no convite? Obrigado!';
    try { await navigator.clipboard.writeText(message); setStatus('Lembrete copiado. Podes enviar manualmente pelo teu canal habitual.', 'success'); }
    catch { setStatus(message, ''); }
  });
  $('#export-button').addEventListener('click', () => {
    if (!guests.length) return;
    const rows = [['Nome', 'Resposta', 'Acompanhantes', 'Recebida em'], ...guests.map((g) => [g.name, g.attending ? 'Vai' : 'Não vai', g.attending ? String(g.companions || 0) : '—', new Intl.DateTimeFormat('pt-PT', { timeZone: 'Africa/Luanda', dateStyle: 'short', timeStyle: 'short' }).format(new Date(g.created_at))])];
    const quote = (v) => { let value = String(v); if (/^\s*[=+\-@]/.test(value)) value = `'${value}`; return `"${value.replace(/"/g, '""')}"`; };
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob(['\uFEFF' + rows.map((r) => r.map(quote).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); link.download = 'YE-lista-de-presencas.csv'; document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(link.href);
  });
  loadGuests();
})();
