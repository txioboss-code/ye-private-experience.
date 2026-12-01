# YE — Private Experience

Convite web responsivo para a festa privada de YE, em 22 de dezembro de 2026, às 16:00 (hora de Luanda, UTC+1). A direção visual combina tipografia de sistema, espaço editorial e tons de carvão, marfim e ouro suave.

## RSVP e lista privada

Os convidados escolhem **Vou conseguir** ou **Não vou conseguir** e indicam o nome. As respostas são guardadas como registos JSON num Vercel Blob privado. A página `/admin` pede um código privado e apresenta nomes, respostas, totais e hora de receção; permite atualizar a lista e exportá-la em CSV. O código é verificado no servidor e fica apenas em memória durante a página aberta. Não recolhemos email.

Depois de uma confirmação positiva ser guardada, o convidado vê um convite pessoal com o nome indicado. Pode partilhar uma imagem pelo menu de partilha do dispositivo ou guardar um PNG para enviar à família. Uma resposta negativa recebe apenas a confirmação normal. O nome não é acrescentado ao URL público.

O projeto está configurado para usar Vercel Blob com acesso privado. As funções usam o token OIDC gerido automaticamente pelo Vercel e o identificador do Blob ligado ao projeto. `ADMIN_TOKEN` está definido no ambiente **Production**. Guarda o código privado fora do projeto e roda-o nas configurações do Vercel se for partilhado indevidamente.

Se o Blob não estiver ligado ao projeto ou se o token de anfitrião faltar, a página informa que o serviço está desligado; não guarda respostas no browser nem afirma que foram registadas. Os limites de uso do Blob no Hobby são gratuitos até à quota incluída; se a quota for excedida, o acesso ao Blob fica suspenso até ao próximo período, sem cobrança de excedente. Confirma os limites atuais no [preçário oficial do Vercel Blob](https://vercel.com/docs/vercel-blob/usage-and-pricing).

## Jogo de cartas

Antes do RSVP, o convidado pode escolher uma carta virada para baixo. Cada sorteio revela uma carta de um baralho de 52 cartas e uma sugestão opcional de estilo: combinações de cor, textura, corte ou um detalhe pessoal. As ideias não são um dress code e não há qualquer obrigação de as seguir. A carta é privada e fica apenas no browser do convidado. As sugestões estão em `public/script.js`; o estilo do baralho e da revelação está em `public/styles.css` e `public/premium.css`.

## Publicação no Vercel

O projeto usa o preset **Other**, publica `public/` e executa as funções em `api/`. Para atualizar o Vercel Drop, envia a pasta deste projeto. Numa ligação Git, usa esta pasta como diretório raiz. As dependências de `package.json` instalam o SDK oficial do Blob.

O store privado `ye-private-rsvps` está ligado ao projeto na região CPT1 (Cidade do Cabo). O código `ADMIN_TOKEN` já está configurado em Production.

## Regras apresentadas no convite

- Telemóvel guardado durante a festa; não é permitido usar.
- Sem fotografias, vídeos ou stories.
- Brincadeiras e interações dependem da vontade de todos; um “não” deve ser respeitado.
- As sugestões das cartas são opcionais; não existe dress code definido.

Edita as regras na secção `#rules` de `public/index.html`.

## Personalização

- Convite, morada, regras e metadados: `public/index.html`.
- Contagem, partilha, calendário, jogo de cartas e RSVP: `public/script.js`.
- Direção visual responsiva: `public/styles.css` e `public/premium.css`.
- Lista privada do anfitrião: `public/admin.html`, `public/admin.css` e `public/admin.js`.
- Data e hora do evento: `2026-12-22T16:00:00+01:00` em `public/script.js`.
- A morada fornecida está no link do Google Maps.
- O calendário não define uma hora de fim, porque não foi fornecida.
