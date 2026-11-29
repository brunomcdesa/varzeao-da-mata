# ADR-0121: Painel do Dono, atrás do Cloudflare Access

**Status:** aceito (29/11/2026)

## Contexto

O que depende do aceite do dono da Liga roda à mão, em workflows do Actions (`tecnico`,
`mover-jogador`, `inscrever-jogador`, `capitao`, `ovr`, `apoiador`…), digitando @ e Time. Não há
caixa de entrada: o pedido para ser Técnico feito pelo site (ADR-0111) grava `tecnico` com
`status = 'PEDIDO'` e ninguém fica sabendo, a não ser o próprio Jogador, que vê "esperando a
aprovação da Liga" no painel dele. O ADR-0111 diz que vale o primeiro pedido de cada Time, mas nada
mostra qual foi o primeiro, e os outros pedidos para o mesmo Time ficavam abertos para sempre.

## Decisão

- **Painel do Dono** em `https://admin.varzeaodamata.com.br`, servido pela borda (`/admin`, página e
  API na mesma origem, sem CORS). Código em `packages/edge/src/admin.ts`.
- **Quem entra é o Cloudflare Access** (Zero Trust, plano grátis), com a política de e-mail do dono
  e login por código no e-mail. A borda confere de novo, em toda rota `/admin`, o JWT que o Access
  põe em `Cf-Access-Jwt-Assertion`: assinatura RS256 pelas chaves da equipe
  (`/cdn-cgi/access/certs`, guardadas por 1 hora e buscadas de novo quando aparece chave nova),
  `aud`, `iss` e validade. Isso é obrigatório: o mesmo worker responde em `*.workers.dev`, onde não
  há Access, e o repositório é público. Sem `ACCESS_EQUIPE` e `ACCESS_AUD`, ou sem JWT válido,
  `/admin` responde 404.
- **POST só com JSON e da própria origem:** um formulário de outro site não chega com o cookie do
  Access. A página tem CSP restrita (script só do próprio `/admin/app.js`) e não abre em frame.
- **Primeira entrega: Técnico.**
  - Caixa de entrada com os pedidos para ser Técnico, por Time e em ordem de chegada, marcando o
    1º pedido de cada Time e o Time que já ganhou Técnico.
  - **Aprovar** roda o `aprovarTecnico` na borda, com a Janela de agora (`janelaDoTecnico`, a mesma
    regra da CLI), e o erro da regra volta na hora para o dono. Depois a borda dispara a coleta (o
    site republica) e, para quem nunca jogou, o workflow `link-de-vinculo` (o link de Vínculo só
    existe na DM; nunca passa pela borda nem pelo log).
  - **Recusar** marca o pedido como `RECUSADO` (migração 037); o Jogador segue jogando e recebe o
    Aviso pessoal (tipo `TECNICO`).
  - Formulário para aprovar quem pediu na DM (@ e Time), igual ao `pnpm liga tecnico`.
- **Um Técnico por Time, também nos pedidos:** aprovar um Técnico (pelo Painel ou pela CLI) derruba
  os outros pedidos para o mesmo Time como `RECUSADO` (`TIME_COM_TECNICO`), com Aviso.
- O workflow `tecnico` e a CLI continuam valendo.

## Próximas entregas

- Pedido de Técnico feito na DM entrando na caixa de entrada (hoje só o do site).
- Formulários para mover, inscrever forçado, OVR à mão, Capitão à mão e Apoiador, disparando os
  workflows que já existem (com o modo "só mostrar").

## Considered Options

- **Vínculo do site com uma lista de admins:** rejeitada. Exige que o dono tenha um Jogador, a
  sessão do Vínculo não vence e, vazada, viraria acesso de dono.
- **Senha própria na borda:** rejeitada. Mais um segredo para guardar e girar, sem segundo fator;
  o Access já faz login, sessão e política sem código nosso.
- **Página no site (Pages) chamando a borda:** rejeitada. O cookie do Access teria que atravessar
  domínios (SameSite, bloqueio de cookie de terceiros no Safari). Com a página na borda, tudo fica
  na mesma origem.
- **Aprovar só disparando o workflow `tecnico`:** rejeitada para o Técnico. O erro da regra (Time
  com Técnico, fora da Janela, banido) só apareceria no log do Actions, minutos depois. Fica para
  as ações que precisam dos segredos do Actions.
