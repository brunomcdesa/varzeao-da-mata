# 0141 — Briga pelo Mata-mata e contra a queda na reta final

- Status: proposto (pedido do dono em 02/12/2026; aguarda aprovação da prévia)
- Data: 2026-12-02

## Contexto

A Briga pelo Mata-mata (ADR-0053) e contra o Rebaixamento (ADR-0115) só aparecia na última Rodada. O dono achou estranho deixar o "assim fica, assim cai" só para o último jogo: quer a projeção também nas Rodadas 5 e 6, além das Chances do Resumo (ADR-0099).

## Decisão

1. **Reta final:** a Briga vale nas 3 últimas Rodadas da Fase de Liga (`RODADAS_DA_RETA_FINAL`), a 5, 6 e 7 de 7.
2. **Mesma conta exata** ("certo de verdade", todos os resultados dos jogos em aberto). Teto de 12 jogos em aberto (`MAXIMO_DE_JOGOS_EM_ABERTO`, 3^12 resultados): com mais, a Partida fica sem Briga. Na Rodada 5 de 7 com 8 Times, o primeiro jogo fica bem no teto.
3. **Plaquinha igual à da última Rodada**, o jogo inteiro (escolha do dono, inclusive o "Assim: depende" amarelo). No apito final, quem não decidiu fica "Segue na briga" (em vez de "Depende das 18h").
4. **Textos:** viga "Rodada 5 de 7 · Garantidos: …", subtítulo "Rodada 5 de 7, jogo das 14h", selo da capa "Reta final" (o "Vale a Semifinal" fica só para a última). Narrador: "Rodada 5 de 7, reta final da Fase de Liga, e a briga pelo Mata-mata esquenta!", "Se terminar assim, a Capivara já garante vaga no Mata-mata", "O Tucano fica sem chance de Mata-mata", "A Capivara garantiu vaga no Mata-mata com antecedência!", "A Onça segue na briga pelo Mata-mata.". Na queda: "já garante a permanência", "já cai pra Série B".
5. **Só Partidas novas:** antes da última Rodada, a Briga só vale para Partidas a partir de 03/12/2026 (`INICIO_DA_RETA_FINAL`); Replays antigos não mudam.
6. A conta fica guardada por Briga (memória em `situacoesNaBriga`), porque o desenho pede a situação a cada quadro.

## Considered Options

- **Só a penúltima Rodada:** rejeitada pelo dono; quer a partir da Rodada 5.
- **Da Rodada 4 (metade, como as Chances):** passaria do teto da conta exata.
- **Plaquinha só quando o placar decide algo:** rejeitada; o dono preferiu igual à última Rodada.

## Consequences

- `@liga/shared`: `BrigaPeloMataMata` ganha `rodada`/`ultimaRodada` (ausentes = última Rodada, compatível com o que já foi gravado); `ehUltimaRodada`, `nomeDaRodadaDaBriga`.
- Não mexe na simulação: sem nova `VERSAO_SIM`.
