(() => {
  const form = document.querySelector('#access-form');
  const input = document.querySelector('#admin-password');
  const button = document.querySelector('#login-button');
  const status = document.querySelector('#admin-status');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = 'A validar…';
    try {
      const response = await fetch('/api/admin-auth', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ password: input.value }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível iniciar sessão.');
      input.value = '';
      window.location.assign('/admin.html');
    } catch (error) {
      status.textContent = error.message;
      input.value = '';
      input.focus();
    } finally { button.disabled = false; }
  });
})();
