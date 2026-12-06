# ADR-0120: Painel de audiência (somente leitura), num Worker à parte e protegido

**Status:** proposto (05/12/2026), aguardando a aprovação do dono

## Contexto

Os números de audiência já estão no banco: site por dia (ADR-0119), Ao Vivo por Partida (ADR-0118) e a
participação (Jogadores, votos). Falta um lugar para ver tudo junto, que depois alimente o media kit.
O Instagram (insights) entra mais tarde, quando a Meta liberar a permissão; o painel não depende dele.

## Decisão

- **Pacote novo `@liga/admin`**: um Worker só de leitura (`varzeao-admin`), separado da borda. A borda é
  pública (o site e o App a chamam, com CORS); proteger o endereço dela com o Access quebraria o App.
  Aqui o endereço inteiro fica atrás do Cloudflare Access.
- Duas rotas: `GET /` (a página, HTML único, sem biblioteca e sem fonte de fora, desenhada com
  `textContent`) e `GET /audiencia.json` (os números, lidos do banco a cada pedido).
- **Fecha por padrão**: sem `ACCESS_EQUIPE` e `ACCESS_AUD` o Worker responde 503; sem um token válido do
  Access (`Cf-Access-Jwt-Assertion`: assinatura RS256, emissor, AUD e validade) responde 403, sem tocar no
  banco. É a segunda trava: se o Access for desligado por engano, o painel continua fechado.
- As consultas ficam em `@liga/worker` (`painelDeAudiencia.ts`), testadas com PGlite. Só agregados.
- Origem vazia aparece como "Direto"; o próprio domínio do site não conta como origem.
- "Jogador ativo" é **provisório**: foi escalado ou votou nos últimos 30 dias. A definição final é do dono.
- O Instagram aparece como "em breve" (`instagram.disponivel = false`).
- Segredo `DATABASE_URL_LEITURA` (papel só de leitura do Neon) é o preferido; sem ele, o workflow usa o
  `DATABASE_URL`. O Worker só faz `SELECT`.

## Consequências

- Quem cuida da conta Cloudflare precisa ligar o Access no endereço do Worker e copiar o AUD
  (passo a passo em `docs/painel-de-audiencia.md`).
- O Worker lê o banco a cada pedido. Para 1 a 3 pessoas isso é irrelevante; se o painel crescer, cabe um cache.
- A exportação para o media kit fica para um PR seguinte.
