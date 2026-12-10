(() => {
  'use strict';

  const EVENT = {
    title: 'YE — Private Experience',
    description: 'Uma tarde e uma noite para lembrar.\nYE convida-te para uma experiência privada em Kilamba, Luanda.',
    start: new Date('2026-12-22T16:00:00+01:00'),
    publicLocation: 'Kilamba, Luanda',
  };
  const RSVP_ENDPOINT = '/api/rsvp';
  const $ = (selector) => document.querySelector(selector);
  const intro = $('#intro');
  const main = $('#main-content');
  const toast = $('#toast');
  const statusBox = $('#rsvp-status');
  const statusText = $('#rsvp-status-text');
  const submitButton = $('#submit-rsvp');
  const companionInput = $('#guest-companions');
  const fallback = $('#rsvp-fallback');
  let toastTimer;
  let selectedAttendance = null;
  let serviceReady = false;

  function announce(message) {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
  }

  $('#open-invite').addEventListener('click', () => {
    intro.classList.add('hidden');
    main.inert = false;
    main.classList.add('visible');
    document.body.classList.add('invitation-open');
    window.setTimeout(() => {
      intro.hidden = true;
      $('#hero-title').focus({ preventScroll: true });
    }, 900);
  });

  const themeToggle = $('#theme-toggle');
  let savedTheme = null;
  try { savedTheme = window.localStorage.getItem('ye-theme'); } catch { /* Storage can be blocked; theme switching still works for this visit. */ }
  if (savedTheme === 'light') document.documentElement.dataset.theme = 'light';
  function updateThemeControl() {
    const light = document.documentElement.dataset.theme === 'light';
    themeToggle.textContent = light ? 'TEMA ESCURO' : 'TEMA CLARO';
    themeToggle.setAttribute('aria-label', light ? 'Ativar tema escuro' : 'Ativar tema claro');
    themeToggle.setAttribute('aria-pressed', String(light));
    document.documentElement.style.colorScheme = light ? 'light' : 'dark';
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = light ? '#f3efe5' : '#171715';
  }
  updateThemeControl();
  themeToggle.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    try { window.localStorage.setItem('ye-theme', next); } catch { /* The selected theme remains applied until navigation. */ }
    updateThemeControl();
  });

  const revealObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries, observer) => entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          observer.unobserve(entry.target);
        }
      }), { threshold: 0.13 })
    : null;
  document.querySelectorAll('.reveal').forEach((element) => {
    if (revealObserver) revealObserver.observe(element);
    else element.classList.add('in-view');
  });

  const countdownParts = { days: $('#days'), hours: $('#hours'), minutes: $('#minutes'), seconds: $('#seconds') };
  function updateCountdown() {
    let remaining = Math.max(0, EVENT.start.getTime() - Date.now());
    const days = Math.floor(remaining / 86400000); remaining %= 86400000;
    const hours = Math.floor(remaining / 3600000); remaining %= 3600000;
    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    countdownParts.days.textContent = String(days).padStart(3, '0');
    countdownParts.hours.textContent = String(hours).padStart(2, '0');
    countdownParts.minutes.textContent = String(minutes).padStart(2, '0');
    countdownParts.seconds.textContent = String(seconds).padStart(2, '0');
    if (EVENT.start.getTime() <= Date.now()) $('#countdown-foot').textContent = 'A EXPERIÊNCIA COMEÇOU · ANGOLA';
  }
  updateCountdown();
  window.setInterval(updateCountdown, 1000);

  const progress = $('#scroll-progress');
  let scrollQueued = false;
  window.addEventListener('scroll', () => {
    if (scrollQueued) return;
    scrollQueued = true;
    window.requestAnimationFrame(() => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
      scrollQueued = false;
    });
  }, { passive: true });

  function invitationUrl() { return window.location.href.split('#')[0]; }
  async function shareInvitation() {
    const shareData = {
      title: EVENT.title,
      text: 'Tens um convite para YE — Private Experience. 22 de dezembro de 2026, às 16:00, em Kilamba, Luanda.',
      url: invitationUrl(),
    };
    shareData.text += ` · ${companions} acompanhante(s)`;
    if (navigator.share) {
      try { await navigator.share(shareData); }
      catch (error) { if (error.name !== 'AbortError') announce('Não foi possível abrir a partilha neste dispositivo.'); }
    } else if (navigator.clipboard?.writeText) {
      try { await navigator.clipboard.writeText(`${shareData.text}\n${shareData.url}`); announce('Convite copiado. Já podes partilhá-lo.'); }
      catch { announce('A partilha não está disponível neste browser.'); }
    } else announce('Copia o endereço desta página para partilhar o convite.');
  }
  $('#share-top').addEventListener('click', shareInvitation);
  $('#share-bottom').addEventListener('click', shareInvitation);

  function calendarDate(date) { return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z'); }
  $('#calendar-button').addEventListener('click', () => {
    const calendar = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//YE//Private Experience//PT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VTIMEZONE', 'TZID:Africa/Luanda', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0100', 'TZNAME:WAT', 'END:STANDARD', 'END:VTIMEZONE',
      'BEGIN:VEVENT', 'UID:ye-private-experience-20261222@invitation.local', `DTSTAMP:${calendarDate(new Date())}`,
      'DTSTART;TZID=Africa/Luanda:20261222T160000', `SUMMARY:${EVENT.title}`,
      `DESCRIPTION:${EVENT.description.replace(/\n/g, '\\n')}`, `LOCATION:${EVENT.publicLocation}`,
      'END:VEVENT', 'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([calendar], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'YE-Private-Experience-2026-12-22.ics';
    document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(link.href);
    announce('Ficheiro de calendário preparado.');
  });

  async function checkRsvpService() {
    try {
      const response = await fetch(RSVP_ENDPOINT, { headers: { Accept: 'application/json' } });
      const data = await response.json();
      serviceReady = response.ok && data.ready === true;
    } catch { serviceReady = false; }
    statusBox.classList.toggle('ready', serviceReady);
    statusBox.classList.toggle('error', !serviceReady);
    statusText.textContent = serviceReady ? 'Confirmação disponível.' : 'Não conseguimos guardar a tua resposta';
    fallback.hidden = true;
  }
  checkRsvpService();

  function updateWhatsappFallback(name = nameInput.value.trim()) {
    const responseText = selectedAttendance === 'no' ? 'não vou conseguir' : 'vou conseguir';
    const message = `Olá YE, ${name || '[nome]'} — ${responseText}.`;
    $('#rsvp-whatsapp').href = `https://wa.me/351936172047?text=${encodeURIComponent(message)}`;
  }

  const rankNames = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'Valete', 'Dama', 'Rei', 'Ás'];
  const suits = [
    { name: 'Copas', symbol: '♥', color: 'red' },
    { name: 'Ouros', symbol: '♦', color: 'red' },
    { name: 'Paus', symbol: '♣', color: 'black' },
    { name: 'Espadas', symbol: '♠', color: 'black' },
  ];
  const looks = [
    ['Noite em preto', 'Preto da cabeça aos pés, com uma silhueta limpa e um único detalhe que chame a atenção.', 'MONOCROMÁTICO · MARCANTE'],
    ['Um toque de ouro', 'Base escura e um apontamento dourado nos acessórios, nos sapatos ou no acabamento.', 'PRETO · METALIZADO'],
    ['Alfaiataria relaxada', 'Uma peça de corte cuidado combinada com algo descontraído. Elegante sem parecer demasiado formal.', 'ESTRUTURA · CONFORTO'],
    ['Branco inesperado', 'Um look claro ou uma peça branca como contraste. Uma ideia para quem gosta de quebrar o óbvio.', 'CLARO · CONTRASTE'],
    ['Textura à meia-luz', 'Mistura duas texturas — por exemplo, mate e brilhante — mantendo a paleta simples.', 'TEXTURA · SUBTILEZA'],
    ['Uma peça protagonista', 'Escolhe uma peça especial e deixa que ela faça o trabalho. O resto pode ficar discreto.', 'UMA PEÇA · ATITUDE'],
    ['Tom sobre tom', 'Combina diferentes tons de uma mesma cor para um resultado tranquilo, mas bem pensado.', 'TONAL · CONTIDO'],
    ['Brilho sem excesso', 'Um detalhe acetinado, metálico ou luminoso dá presença ao look sem precisar de dominar tudo.', 'BRILHO · EQUILÍBRIO'],
    ['Clássico com twist', 'Parte de uma combinação clássica e acrescenta um detalhe inesperado que tenha a tua assinatura.', 'CLÁSSICO · PESSOAL'],
    ['Contraste de formas', 'Experimenta equilibrar uma peça mais estruturada com outra fluida ou mais leve.', 'FORMA · MOVIMENTO'],
    ['Acessório em foco', 'Mantém o conjunto simples e escolhe um acessório para ser o ponto de conversa.', 'DETALHE · IDENTIDADE'],
    ['O teu próprio código', 'Ignora a tendência: escolhe aquilo em que te sentes melhor e acrescenta um detalhe só teu.', 'LIVRE · AUTÊNTICO'],
  ];
  const cardStack = $('#card-stack');
  const cardResult = $('#card-result');
  const drawnCard = $('#drawn-card');
  const cardPrompt = $('#deck-prompt');
  function revealCard(button) {
    const rank = Math.floor(Math.random() * rankNames.length);
    const suit = Math.floor(Math.random() * suits.length);
    const prompt = Math.floor(Math.random() * looks.length);
    const cardName = `${rankNames[rank]} de ${suits[suit].name}`;
    const suitColor = suits[suit].color;
    cardStack.querySelectorAll('.playing-card').forEach((card) => {
      card.disabled = true;
      card.classList.remove('is-selected');
    });
    cardStack.classList.add('has-selection');
    button.classList.add('is-selected');
    drawnCard.className = `drawn-card ${suitColor}`;
    drawnCard.setAttribute('aria-label', `${cardName}, ${suits[suit].symbol}`);
    drawnCard.innerHTML = `<span class="drawn-corner">${rankNames[rank]}<b>${suits[suit].symbol}</b></span><span class="drawn-center">${suits[suit].symbol}</span><span class="drawn-corner bottom">${rankNames[rank]}<b>${suits[suit].symbol}</b></span>`;
    $('#card-result-title').textContent = looks[prompt][0];
    $('#card-result-copy').textContent = looks[prompt][1];
    $('#look-details').textContent = looks[prompt][2];
    cardPrompt.textContent = `Saiu ${cardName}. Uma sugestão, se te apetecer.`;
    button.classList.add('is-revealing');
    window.setTimeout(() => button.classList.remove('is-revealing'), 480);
    if (navigator.vibrate) navigator.vibrate(14);
    cardResult.hidden = false;
  }
  cardStack.querySelectorAll('.playing-card').forEach((button) => {
    button.addEventListener('click', () => revealCard(button));
  });
  $('#card-redraw').addEventListener('click', () => {
    cardResult.hidden = true;
    cardPrompt.textContent = 'Toca numa carta para a revelar.';
    cardStack.querySelectorAll('.playing-card').forEach((card) => {
      card.disabled = false;
      card.classList.remove('is-selected');
    });
    cardStack.classList.remove('has-selection');
    cardStack.querySelector('.playing-card').focus();
  });
  $('#card-save').addEventListener('click', () => {
    const rank = drawnCard.querySelector('.drawn-corner')?.textContent?.trim() || 'YE';
    const suit = drawnCard.classList.contains('red') ? '#a26553' : '#171714';
    const suggestion = $('#card-result-title').textContent;
    const copy = $('#card-result-copy').textContent;
    const safe = (value) => value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350"><rect width="1080" height="1350" fill="#171715"/><rect x="38" y="38" width="1004" height="1274" rx="34" fill="none" stroke="#d2b579" stroke-width="3"/><rect x="62" y="62" width="956" height="1226" rx="24" fill="none" stroke="#d2b579" stroke-opacity=".35"/><text x="540" y="155" text-anchor="middle" fill="#f2eee4" font-family="Georgia,serif" font-size="52" letter-spacing="-5">YE</text><text x="540" y="220" text-anchor="middle" fill="#cfc5ae" font-family="Arial,sans-serif" font-size="17" letter-spacing="5">PRIVATE EXPERIENCE · LUANDA</text><rect x="336" y="300" width="408" height="570" rx="26" fill="#f5f1e7"/><text x="385" y="370" fill="${suit}" font-family="Georgia,serif" font-size="30">${safe(rank)}</text><text x="540" y="640" text-anchor="middle" fill="${suit}" font-family="Georgia,serif" font-size="176">${safe(drawnCard.querySelector('.drawn-center')?.textContent || '✦')}</text><text x="540" y="980" text-anchor="middle" fill="#d2b579" font-family="Arial,sans-serif" font-size="20" letter-spacing="4">A TUA CARTA DE LOOK</text><text x="540" y="1050" text-anchor="middle" fill="#f2eee4" font-family="Georgia,serif" font-size="45">${safe(suggestion)}</text><foreignObject x="140" y="1090" width="800" height="150"><div xmlns="http://www.w3.org/1999/xhtml" style="font:22px/1.5 Arial,sans-serif;color:#cfc5ae;text-align:center">${safe(copy)}</div></foreignObject></svg>`;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    link.download = 'carta-look-ye.svg'; document.body.append(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    announce('Carta guardada como imagem.');
  });

  const form = $('#rsvp-form');
  const nameInput = $('#guest-name');
  const result = $('#rsvp-result');
  const choice = $('#rsvp-choice');
  const answerLabel = $('#selected-label');
  function chooseAttendance(value) {
    selectedAttendance = value;
    companionInput.disabled = value !== 'yes';
    if (value !== 'yes') companionInput.value = '0';
    answerLabel.textContent = value === 'yes' ? 'A tua resposta: Vou conseguir' : 'A tua resposta: Não vou conseguir';
    choice.hidden = true;
    form.hidden = false;
    result.hidden = true;
    nameInput.focus();
  }
  choice.querySelectorAll('[data-attendance]').forEach((button) => {
    button.addEventListener('click', () => chooseAttendance(button.dataset.attendance));
  });
  $('#change-answer').addEventListener('click', () => {
    form.hidden = true;
    choice.hidden = false;
    companionInput.disabled = false;
    choice.querySelector(`[data-attendance="${selectedAttendance}"]`).focus();
  });

  function setError(input, message, target) {
    target.textContent = message;
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function inviteSvg(name, fullAddress, companions, qrData) {
    const safeName = name.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
    })[character]);
    const safeAddress = fullAddress.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
    })[character]);
    const guestNameSize = Math.max(22, Math.min(72, Math.floor(920 / (name.length * 0.58))));
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
      <defs><linearGradient id="paper" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#f3f2ef"/></linearGradient><radialGradient id="glow"><stop stop-color="#d8c6a2" stop-opacity=".32"/><stop offset="1" stop-color="#d8c6a2" stop-opacity="0"/></radialGradient></defs>
      <rect width="1080" height="1350" fill="url(#paper)"/><circle cx="820" cy="360" r="410" fill="url(#glow)"/>
      <rect x="42" y="42" width="996" height="1266" rx="26" fill="none" stroke="#c2a878" stroke-width="2"/><rect x="58" y="58" width="964" height="1234" rx="19" fill="none" stroke="#c2a878" stroke-opacity=".38"/>
      <text x="540" y="150" text-anchor="middle" fill="#1d1d1f" font-family="Arial,sans-serif" font-size="42" font-weight="700" letter-spacing="-4">YE<tspan baseline-shift="super" font-size="15" letter-spacing="0">®</tspan></text>
      <text x="540" y="204" text-anchor="middle" fill="#74747a" font-family="Arial,sans-serif" font-size="16" letter-spacing="4">PRIVATE EXPERIENCE · LUANDA</text>
      <line x1="420" y1="265" x2="660" y2="265" stroke="#c2a878" stroke-width="2"/>
      <text x="540" y="385" text-anchor="middle" fill="#8b7044" font-family="Arial,sans-serif" font-size="18" letter-spacing="5">CONVITE PESSOAL</text>
      <text x="540" y="475" text-anchor="middle" fill="#1d1d1f" font-family="Arial,sans-serif" font-size="40">YE convida</text>
      <text x="540" y="595" text-anchor="middle" fill="#1d1d1f" font-family="Arial,sans-serif" font-size="${guestNameSize}" font-weight="600">${safeName}</text>
      <text x="540" y="670" text-anchor="middle" fill="#6e6e73" font-family="Arial,sans-serif" font-size="25">para uma experiência privada.</text>
      <text x="540" y="812" text-anchor="middle" fill="#1d1d1f" font-family="Arial,sans-serif" font-size="24" font-weight="600" letter-spacing="2">22 DE DEZEMBRO, 2026 · 16:00</text>
      <text x="540" y="895" text-anchor="middle" fill="#1d1d1f" font-family="Arial,sans-serif" font-size="17" font-weight="600">${safeAddress}</text>
      <rect x="125" y="1080" width="830" height="1" fill="#d5d0c6"/>
      <text x="540" y="1144" text-anchor="middle" fill="#8b7044" font-family="Arial,sans-serif" font-size="17" letter-spacing="3">PRESENÇA CONFIRMADA</text>
      <text x="540" y="1190" text-anchor="middle" fill="#85858b" font-family="Arial,sans-serif" font-size="16">Podes partilhar este convite com a tua família.</text>
      <text x="540" y="1250" text-anchor="middle" fill="#a2a0a0" font-family="Arial,sans-serif" font-size="13" letter-spacing="3">YE · 22.12.2026</text>
      <text x="540" y="1010" text-anchor="middle" fill="#8b7044" font-family="Arial,sans-serif" font-size="16" letter-spacing="2">PRESENCA CONFIRMADA · ACOMPANHANTES: ${companions}</text>
      <image x="820" y="1100" width="120" height="120" href="${qrData}"/>
      <text x="880" y="1240" text-anchor="middle" fill="#8b7044" font-family="Arial,sans-serif" font-size="12" letter-spacing="2">QR ENTRADA</text>
    </svg>`;
  }

  async function personalInvitePng(name, fullAddress, companions, ticketCode) {
    const qrResponse = await fetch(`/api/ticket-qr?code=${encodeURIComponent(ticketCode)}`, { cache: 'no-store' });
    if (!qrResponse.ok) throw new Error('QR unavailable.');
    const qrSvg = await qrResponse.text();
    const qrData = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(qrSvg)))}`;
    const svgBlob = new Blob([inviteSvg(name, fullAddress, companions, qrData)], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);
    try {
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
        image.src = svgUrl;
      });
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1350;
      canvas.getContext('2d').drawImage(image, 0, 0);
      return await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    } finally { URL.revokeObjectURL(svgUrl); }
  }

  function nameFilePart(name) {
    return name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 40) || 'convidado';
  }

  async function downloadPersonalInvite(name, fullAddress, companions, ticketCode) {
    try {
      const png = await personalInvitePng(name, fullAddress, companions, ticketCode);
      if (!png) throw new Error('Não foi possível preparar a imagem.');
      const url = URL.createObjectURL(png);
      const link = document.createElement('a');
      link.href = url;
      link.download = `convite-ye-${nameFilePart(name)}.png`;
      document.body.append(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      announce('Convite pessoal guardado como imagem.');
    } catch { announce('Não foi possível preparar a imagem neste dispositivo.'); }
  }

  async function sharePersonalInvite(name, fullAddress, companions, ticketCode) {
    const shareData = {
      title: `Convite pessoal de ${name} · YE`,
      text: `A presença de ${name} está confirmada para YE — Private Experience. 22 de dezembro de 2026, às 16:00, em Kilamba, Luanda.`,
      url: invitationUrl(),
    };
    try {
      const png = await personalInvitePng(name, fullAddress, companions, ticketCode);
      const file = png && new File([png], `convite-ye-${nameFilePart(name)}.png`, { type: 'image/png' });
      if (navigator.share && file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: shareData.title, text: shareData.text, files: [file] });
      } else if (navigator.share) await navigator.share(shareData);
      else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(`${shareData.text}\n${shareData.url}`);
        announce('Texto do convite copiado. Também podes guardar a imagem.');
      } else announce('Guarda a imagem do convite para a partilhares.');
    } catch (error) {
      if (error.name !== 'AbortError') announce('Não foi possível abrir a partilha neste dispositivo.');
    }
  }

  function showPersonalInvite(name, fullAddress, companions, ticketCode) {
    const card = document.createElement('article');
    card.className = 'personal-invite';
    const paper = document.createElement('div');
    paper.className = 'personal-invite-paper';
    const masthead = document.createElement('header');
    masthead.className = 'personal-invite-masthead';
    const brand = document.createElement('strong');
    brand.className = 'personal-invite-brand';
    brand.innerHTML = 'YE<sup>®</sup>';
    const edition = document.createElement('span');
    edition.textContent = 'PRIVATE EXPERIENCE · LUANDA';
    masthead.append(brand, edition);
    const divider = document.createElement('div');
    divider.className = 'personal-invite-divider';
    const body = document.createElement('div');
    body.className = 'personal-invite-body';
    const overline = document.createElement('p');
    overline.className = 'eyebrow personal-invite-kicker';
    overline.textContent = 'CONVITE PESSOAL';
    const title = document.createElement('h3');
    title.textContent = 'YE convida';
    const guest = document.createElement('p');
    guest.className = 'personal-invite-guest';
    guest.textContent = name;
    const copy = document.createElement('p');
    copy.className = 'personal-invite-copy';
    copy.textContent = 'para uma experiência privada.';
    const date = document.createElement('p');
    date.className = 'personal-invite-date';
    date.textContent = '22 DE DEZEMBRO, 2026 · 16:00';
    const location = document.createElement('div');
    location.className = 'personal-invite-location';
    const place = document.createElement('strong');
    place.textContent = 'KILAMBA, BLOCO Q';
    const address = document.createElement('span');
    address.textContent = fullAddress;
    const city = document.createElement('span');
    city.textContent = 'Kilamba · Luanda · Angola';
    location.append(place, address, city);
    const qrWrap = document.createElement('div'); qrWrap.className = 'personal-invite-qr';
    const qrImage = document.createElement('img'); qrImage.alt = 'QR pessoal para check-in'; qrImage.width = 116; qrImage.height = 116;
    qrImage.src = `/api/ticket-qr?code=${encodeURIComponent(ticketCode)}`;
    const qrLabel = document.createElement('span'); qrLabel.textContent = 'QR DE ENTRADA'; qrWrap.append(qrImage, qrLabel);
    body.append(overline, title, guest, copy, date, location, qrWrap);
    const footer = document.createElement('footer');
    footer.className = 'personal-invite-footer';
    const attendance = document.createElement('strong');
    attendance.textContent = 'PRESENÇA CONFIRMADA';
    const familyCopy = document.createElement('span');
    familyCopy.textContent = 'Podes partilhar este convite com a tua família.';
    const companionCopy = document.createElement('span');
    companionCopy.textContent = `Acompanhantes: ${companions}`;
    const signature = document.createElement('small');
    signature.textContent = 'YE · 22.12.2026';
    footer.append(attendance, companionCopy, familyCopy, signature);
    paper.append(masthead, divider, body, footer);
    const actions = document.createElement('div');
    actions.className = 'personal-invite-actions';
    const shareButton = document.createElement('button');
    shareButton.type = 'button'; shareButton.className = 'personal-invite-share';
    shareButton.textContent = 'PARTILHAR CONVITE';
    shareButton.addEventListener('click', () => sharePersonalInvite(name, fullAddress, companions, ticketCode));
    const saveButton = document.createElement('button');
    saveButton.type = 'button'; saveButton.className = 'personal-invite-save';
    saveButton.textContent = 'GUARDAR';
    saveButton.addEventListener('click', () => downloadPersonalInvite(name, fullAddress, companions, ticketCode));
    const maps = document.createElement('a');
    maps.className = 'personal-invite-save personal-invite-directions';
    maps.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`;
    maps.target = '_blank'; maps.rel = 'noreferrer';
    maps.textContent = 'ABRIR DIREÇÕES';
    const copyAddress = document.createElement('button');
    copyAddress.type = 'button'; copyAddress.className = 'personal-invite-save';
    copyAddress.textContent = 'COPIAR MORADA';
    copyAddress.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(fullAddress); announce('Morada copiada.'); }
      catch { announce(fullAddress); }
    });
    shareButton.textContent = 'PARTILHAR';
    actions.append(maps, copyAddress, shareButton, saveButton);
    card.append(paper, actions);
    result.replaceChildren(card);
    result.tabIndex = -1;
    result.hidden = false;
    result.focus({ preventScroll: true });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = nameInput.value.trim();
    const companions = Number(companionInput.value);
    const validName = name.length >= 2;
    setError(nameInput, validName ? '' : 'Indica o teu nome (pelo menos 2 caracteres).', $('#name-error'));
    if (!validName) { nameInput.focus(); return; }
    updateWhatsappFallback(name);
    if (!serviceReady) {
      statusText.textContent = 'Não conseguimos guardar a tua resposta';
      fallback.hidden = false;
      return;
    }
    submitButton.disabled = true;
    submitButton.querySelector('span:first-child').textContent = 'A REGISTAR…';
    try {
      const response = await fetch(RSVP_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ name, attending: selectedAttendance === 'yes', companions, website: form.elements.website.value }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível registar a resposta.');
      form.hidden = true;
      if (selectedAttendance === 'yes') showPersonalInvite(name, data.invite.address, data.invite.companions ?? companions, data.invite.ticketCode);
      else {
        result.replaceChildren();
        result.textContent = data.message || 'Resposta registada. Obrigado por responderes.';
        result.hidden = false;
      }
      statusText.textContent = 'Resposta registada e disponível para o anfitrião.';
      fallback.hidden = true;
    } catch (error) {
      result.textContent = `${error.message} A tua resposta não foi confirmada.`;
      result.hidden = false;
      statusBox.classList.remove('ready');
      statusBox.classList.add('error');
      statusText.textContent = 'Não conseguimos guardar a tua resposta';
      fallback.hidden = false;
      updateWhatsappFallback(name);
      submitButton.disabled = false;
      submitButton.querySelector('span:first-child').textContent = 'TENTAR NOVAMENTE';
    }
  });
})();
