# 0190 — Conta da Liga

- Status: aceito (prévias das telas e do e-mail aprovadas em 15/12/2026)
- Data: 2026-12-15

## Contexto

O Vínculo (ADR-0013 e ADR-0082) mora no localStorage do navegador. Cada navegador tem um único personagem. Limpar o navegador, trocar de celular ou instalar o App obriga a vincular de novo, e o navegador do Instagram divide o armazenamento entre as contas logadas. A ideia veio da Liga das Torcidas, que tem login com Google e com e-mail.

## Decisão

- **Vale a partir da T5**, já na Pré-temporada (`contaDaLiga(temporadaDoApp(liga))`, como o App). Antes disso nada muda: as rotas `/conta/*` ficam fechadas e o Vínculo segue só pelo navegador.

- Nasce a **Conta da Liga**: o lugar onde o Vínculo mora. Ela serve em qualquer aparelho, no App e no navegador.
- Formas de entrar:
  - **Google** (OAuth);
  - **link mágico por e-mail**, sem senha, válido por 15 minutos e de uso único, enviado pelo Email Sending da Cloudflare (Workers Paid), do remetente **Varzeão da Mata <entrar@varzeaodamata.com.br>**, com a logo da Liga no topo. Google e e-mail com o mesmo endereço caem na mesma Conta.
  - Link de Vínculo aberto antes de entrar vai junto no pedido de entrada e vale quando a pessoa entra, mesmo em outro navegador (o link do e-mail costuma abrir fora do Instagram).
- No navegador do Instagram, o botão do Google some, porque o Google recusa o OAuth em WebView (`disallowed_useragent`). A tela oferece o e-mail ou "abrir no navegador".
- **A conta não prova o @.** Quem prova continua sendo a DM (código VZ ou link de Vínculo), **uma única vez por @**. Depois disso, o @ vale em toda sessão daquela conta.
- **Vários Jogadores por conta**, com troca rápida. Cada @ é provado pela DM da própria conta do Instagram.
- **Migração:** quem já tem Vínculo num navegador e entra na conta por ele leva o Vínculo junto, sem nova DM.
- **Vínculo sem conta:** a partir da T5, Vínculo novo só com Conta. Os Vínculos antigos continuam funcionando até a pessoa entrar.
- Um @ fica em uma conta só. Vincular o @ em outra conta tira o @ da anterior. As sessões de Jogador da Conta antiga caem.

## Segurança

- Credencial do Google (client secret) fica só na Cloudflare. O Bruno configura.
- No KV ou no banco ficam só hashes de sessões e de tokens do link mágico.
- O link mágico tem limite por e-mail (3 por hora) e por IP (10 por hora). O e-mail aparece mascarado na tela.
- O Google é lido do `id_token` que o próprio Google devolve no `/token` (canal direto); confere `aud`, `iss` e `email_verified`.
- A volta depois de entrar só aceita páginas do próprio site (`#/...`).

## Consequências

- O e-mail fica guardado na Conta (só para mandar o link). Apagar a Conta a pedido da pessoa (LGPD) é a rota `POST /conta/apagar` (`confirmar: 'APAGAR'`): some a Conta, o e-mail, as sessões e o pedido de entrada em aberto, a ligação com cada @ e as sessões dos Jogadores dela. Os Jogadores ficam na Liga. O site tem o botão "Apagar minha conta" em Minha conta, com confirmação (prévia aprovada em 21/12/2026).

- Precisa criar o cliente OAuth no Google Cloud (na conta do Varzeão) e liberar o envio de e-mail no domínio varzeaodamata.com.br.
- O GLOSSARY ganha **Conta** (onde o Vínculo mora). "Vínculo" continua sendo a prova de que o @ é seu.
