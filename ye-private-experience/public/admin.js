(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const form = $('#access-form');
  const tokenInput = $('#admin-token');
  const button = $('#load-button');
  const status = $('#admin-status');
  const panel = $('#guest-panel');
  let token = '';
  let guests = [];

  function setStatus(message, kind = '') {
    status.textContent = message;
    status.className = `admin-status ${kind}`.trim();
  }

  function showGuests(records) {
    guests = records;
    const yes = records.filter((guest) => guest.attending).length;
    $('#total-count').textContent = String(records.length);
    $('#yes-count').textContent = String(yes);
    $('#no-count').textContent = String(records.length - yes);
    const body = $('#guest-list');
    body.replaceChildren();
    records.forEach((guest) => {
      const row = document.createElement('tr');
      const name = document.createElement('td'); name.textContent = guest.name;
      const response = document.createElement('td');
      const badge = document.createElement('span'); badge.className = `attendance${guest.attending ? '' : ' no'}`;
      const dot = document.createElement('i');
      const label = document.createElement('span'); label.textContent = guest.attending ? 'Vai' : 'Não vai';
      badge.append(dot, label); response.append(badge);
      const received = document.createElement('td');
      received.textContent = new Intl.DateTimeFormat('pt-PT', {
        timeZone: 'Africa/Luanda', dateStyle: 'medium', timeStyle: 'short',
      }).format(new Date(guest.created_at));
      row.append(name, response, received); body.append(row);
    });
    $('#empty-state').hidden = records.length > 0;
    $('#export-button').disabled = records.length === 0;
    $('#updated-at').textContent = `Atualizado às ${new Intl.DateTimeFormat('pt-PT', {
      timeZone: 'Africa/Luanda', hour: '2-digit', minute: '2-digit',
    }).format(new Date())}`;
    panel.hidden = false;
  }

  async function loadGuests() {
    button.disabled = true;
    button.firstChild.textContent = 'A CARREGAR ';
    setStatus('A validar o código e a carregar respostas…');
    try {
      const response = await fetch('/api/guests', {
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível abrir a lista.');
      showGuests(Array.isArray(data.guests) ? data.guests : []);
      setStatus('Lista privada carregada.', 'success');
    } catch (error) {
      panel.hidden = true;
      token = '';
      setStatus(`${error.message} Confirma a configuração do backend e tenta novamente.`, 'error');
    } finally {
      button.disabled = false;
      button.firstChild.textContent = 'ABRIR LISTA ';
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    token = tokenInput.value;
    tokenInput.value = '';
    if (!token) { setStatus('Introduz o código privado do anfitrião.', 'error'); return; }
    loadGuests();
  });
  $('#refresh-button').addEventListener('click', loadGuests);
  $('#export-button').addEventListener('click', () => {
    if (!guests.length) return;
    const rows = [['Nome', 'Resposta', 'Recebida em'], ...guests.map((guest) => [
      guest.name,
      guest.attending ? 'Vai' : 'Não vai',
      new Intl.DateTimeFormat('pt-PT', { timeZone: 'Africa/Luanda', dateStyle: 'short', timeStyle: 'short' }).format(new Date(guest.created_at)),
    ])];
    const csvCell = (field) => {
      let value = String(field);
      if (/^\s*[=+\-@]/.test(value)) value = `'${value}`;
      return `"${value.replace(/"/g, '""')}"`;
    };
    const csv = '\uFEFF' + rows.map((row) => row.map(csvCell).join(';')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'YE-lista-de-presencas.csv';
    document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(link.href);
  });
})();
