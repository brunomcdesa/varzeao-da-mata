# ADR-0143: o consultar-jogador mostra o cargo de Técnico jogo a jogo

- **Situação:** aceita (02/12/2026).

## Contexto

Em 02/12 o @foco7__ perdeu o cargo de Técnico da Preguiça por inatividade (3 jogos sem decisão,
ADR-0111), no meio dos dias de Copa e Amistosos, e o Técnico da Capivara também. Pelo site
parecia que ele tinha confirmado Formação e Postura, mas nada mostrava ao dono o que o Técnico
de fato decidiu em cada jogo: o plano que aparece pode ser a Sugestão do Capitão ou o padrão.

## Decisão

- O `consultar-jogador` (só leitura) ganha a seção **Técnico** para quem é ou foi Técnico: cada
  cargo com Time, situação, aprovação, última decisão e saída (com o motivo).
- Em cada cargo, os últimos 12 jogos do Time no período: tipo (Liga, Copa, Amistoso), rival, se o
  Técnico decidiu (campos, Formação, Postura e a hora da linha) ou não (Sugestão do Capitão ou
  plano padrão) e se o jogo contou na inatividade (jogado depois da última decisão).
- Com o cargo ativo, mostra quantos jogos já contaram dos 3.
- A regra de inatividade não muda aqui: a seção serve para confirmar a causa antes de mexer.

## Consequências

- O dono confere pelo workflow `consultar-jogador` se um Técnico caiu com razão, sem abrir o banco.
