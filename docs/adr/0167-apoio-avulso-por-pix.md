# 0167 — Apoio avulso por Pix

- Status: aceito (decidido com o dono em 02/12/2026). Revisto no mesmo dia pelo ADR-0168: sem Apoia-se, o "Apoio avulso" passa a se chamar só Apoio, dá o Item somando R$ 15 na Temporada, e o Selo é sempre histórico.
- Data: 2026-12-02
- Complementa: ADR-0108

## Contexto

O ADR-0108 previu o apoio dos fãs só pelo Apoia-se, que é mensal. Muita gente prefere dar um Pix de uma vez, de qualquer valor, sem cadastro. A página do Apoia-se ainda não existe. A conta tem menos de mil seguidores, então o volume de Pix é pequeno.

## Decisão

- **Papel:** o Pix é um **Apoio avulso**, pago uma vez e de qualquer valor. O apoio mensal continua sendo o do Apoia-se. Não existe "Pix mensal".
- **Regra de ouro (ADR-0108) igual:** o Apoio avulso nunca compra OVR, Habilidade, Escalação, Transferência nem Moedas. Também não há sorteio nem prêmio por Pix.
- **QR estático, sem intermediário:** o site monta o BR Code (copia e cola e QR) com a chave aleatória do dono e o valor, sem txid (`***`). O txid tirado do @ saiu em 14/12/2026: o primeiro Pix de teste (Itaú → Banco Inter) foi recusado pelo banco do recebedor ("Ordem rejeitada pelo participante do usuário recebedor"), e o mesmo Pix com `***` passou. O @ na descrição do QR (26-02) passou no Inter, mas não aparece para quem recebe, então também ficou de fora. Não há taxa nem webhook. A troca para QR dinâmico, por intermediário com aviso automático, fica para quando o volume pedir, depois de pesquisar taxas e exigências.
- **Conta:** é a conta pessoal do dono, com **chave aleatória**, para o CPF não ficar público. A chave fica no segredo `LIGA_PIX_CHAVE` do ambiente PROD, que a borda recebe como `PIX_CHAVE`, e nunca vai para o código. Quando abrir o CNPJ (no 1º patrocínio, ADR-0108), basta trocar a chave.
- **Ligação com o Jogador:** quem pagou avisa na página Apoie com o @, o valor e o nome que aparece no Pix. O aviso fica pendente no Painel do Dono. O dono confere no extrato e então aprova ou recusa. Sem decisão, o aviso expira em 7 dias. Cada @ tem no máximo 3 avisos pendentes, e cada rede no máximo 10 avisos por hora. Com o Turnstile configurado, o anti-robô vale como no voto.
- **Privacidade:** o nome do pagador serve só para conferir. Ele é apagado quando o aviso é aprovado, recusado ou expira. Ficam só o @, o valor e as datas.
- **O que dá:**
  - O Selo de Apoiador entra direto como histórico ("Apoiou na T3"). O "Apoiador" ativo continua sendo só do mensal.
  - O @ vai para os créditos do Resumo da Temporada, numa lista única com os Apoiadores mensais, sem valor e sem dizer como a pessoa pagou.
  - O Item de Apoiador não, porque continua sendo do mensal de R$ 15.
  - Quem não joga entra só nos créditos.
- **Valor:** qualquer valor acima de zero. A página tem botões de R$ 5, R$ 10 e R$ 20 e um campo de valor livre.
- **Agradecimento:** quem tem Vínculo e os Avisos do App ligados recebe um Aviso pessoal (`APOIO`) quando o dono aprova. Nada público sai sem a aprovação do dono.
- **Temporada:** o Apoio avulso conta na Temporada mais recente (a mesma regra do Apoiador). Ele já vale na T3.
- **Onde aparece:** a página `#/apoie` no site e no App (menu de cima, rodapé e a folha "Mais"), o link na bio (que leva à página Apoie, para onde aponta o "Apoie também: link na bio" da cartela de Apoiadores no fim do Resumo da Temporada) e um Reels "Apoie a Liga", com rascunho aprovado pelo dono, mais um item no destaque Site e App. Enquanto o Apoia-se não existe, a página só tem o Pix.

## Consequências

- O dono confere cada Pix à mão. Com pouco volume, isso é rápido. Se crescer, o caminho é o QR dinâmico.
- Quem confirma o pagamento é o nome junto com o valor e o horário, no extrato.
- Sem `LIGA_PIX_CHAVE`, a página Apoie mostra "em breve" e nada quebra.
- Tabela nova `apoio_avulso` (migração 050). O Selo e os créditos leem os apoios mensais e os Apoios avulsos aprovados juntos.
- O painel de audiência (ADR-0120) ganhou a seção "Apoios (Pix)", só com números somados: arrecadado na Temporada e no total, Apoios, Apoiadores, valor médio, quantos têm a Faixa, avisos esperando, expirados e recusados, e Apoios por dia. Nenhum @ nem valor de cada pessoa aparece. Se o papel só de leitura do banco não enxergar a tabela, só essa seção some.
