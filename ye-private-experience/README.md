# YE — Private Experience

Convite web responsivo para a festa privada de YE, em 22 de dezembro de 2026, às 16:00 (hora de Luanda, UTC+1). A direção visual combina tipografia de sistema, espaço editorial e tons de carvão, marfim e ouro suave.

## RSVP e lista privada

Os convidados escolhem **Vou conseguir** ou **Não vou conseguir**, indicam o nome e podem escolher 0, 1 ou 2 acompanhantes. As respostas são guardadas como registos JSON num Vercel Blob privado. O anfitrião inicia sessão em `/host-login.html`; a palavra-passe `ADMIN_TOKEN` é verificada no servidor, que emite um cookie de sessão `HttpOnly`, `Secure`, `SameSite=Strict`, com validade de oito horas. `/admin.html` e `/admin` redirecionam para o convite sem sessão válida. A lista inclui nomes, respostas, acompanhantes, totais e hora de receção e permite exportar CSV.

O local público mostra apenas **Kilamba, Luanda**. Depois de uma confirmação positiva ser guardada, a API devolve a morada completa ao convidado e mostra-a no cartão pessoal, com direções, cópia, guardar como PNG e partilha. Uma resposta negativa recebe apenas a confirmação normal. A morada completa e o nome não são acrescentados ao URL público.

O projeto está configurado para usar Vercel Blob com acesso privado. As funções usam o token OIDC gerido automaticamente pelo Vercel e o identificador do Blob ligado ao projeto. `ADMIN_TOKEN` e `EVENT_PRIVATE_ADDRESS` estão definidos como segredos no ambiente **Production**. A variável da morada é necessária para o convite pessoal; não a coloques no HTML nem no JavaScript público.

Se o Blob não estiver ligado ao projeto ou se o token de anfitrião faltar, a página informa que o serviço está desligado; não guarda respostas no browser nem afirma que foram registadas. Os limites de uso do Blob no Hobby são gratuitos até à quota incluída; se a quota for excedida, o acesso ao Blob fica suspenso até ao próximo período, sem cobrança de excedente. Confirma os limites atuais no [preçário oficial do Vercel Blob](https://vercel.com/docs/vercel-blob/usage-and-pricing).

## Jogo de cartas

Antes do RSVP, o convidado pode escolher uma carta virada para baixo. Cada sorteio revela uma carta de um baralho de 52 cartas e uma sugestão opcional de estilo: combinações de cor, textura, corte ou um detalhe pessoal. As ideias não são um dress code e não há qualquer obrigação de as seguir. A carta é privada e fica apenas no browser do convidado. As sugestões estão em `public/script.js`; o estilo do baralho e da revelação está em `public/styles.css` e `public/premium.css`.

## Publicação no Vercel

O projeto usa o preset **Other**, publica `public/` e executa as funções em `api/`. Para atualizar o Vercel Drop, envia a pasta deste projeto. Numa ligação Git, usa esta pasta como diretório raiz. As dependências de `package.json` instalam o SDK oficial do Blob.

O store privado `ye-private-rsvps` está ligado ao projeto na região CPT1 (Cidade do Cabo). O código `ADMIN_TOKEN` já está configurado em Production.

## Personalização

- Convite e metadados: `public/index.html`.
- Morada completa privada: segredo `EVENT_PRIVATE_ADDRESS` no Vercel; resposta positiva: `api/rsvp.mjs`.
- Contagem, partilha, calendário, jogo de cartas e RSVP: `public/script.js`.
- Direção visual responsiva: `public/styles.css` e `public/premium.css`.
- Acesso privado do anfitrião: `public/host-login.html`, `api/admin-auth.mjs`, `api/admin-page.mjs`, `api/admin-logout.mjs` e `api/lib/admin-session.mjs`.
- Data e hora do evento: `2026-12-22T16:00:00+01:00` em `public/script.js`.
- A morada fornecida está no link do Google Maps.
- O calendário não define uma hora de fim, porque não foi fornecida.
