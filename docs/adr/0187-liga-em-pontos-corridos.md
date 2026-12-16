# ADR-0187: Liga em pontos corridos, turno e returno, a partir da T5

- **Situação:** aceita (15/12/2026). Regras, telas do site e Resumo prontos; faltam o Ao Vivo e o Narrador das Partidas. Vale da T5 em diante; as Temporadas
  anteriores não mudam.

## Contexto

A Fase de Liga já é por pontos, mas o campeão sai das Semifinais e da Final. O dono quer que o
campeão seja o Time de melhor campanha. A Copa continua sendo a disputa de mata-mata.

## Decisão

- **Formato:** cada Série (10 Times) joga turno e returno, 18 Rodadas, uma por dia. Não há mais
  Semifinais nem Final da Liga: o 1º da tabela é o campeão da Série.
- **Desempate:** pontos, vitórias, saldo, gols marcados, confronto direto (pontos e depois saldo
  nos jogos entre os empatados) e, por fim, sorteio com semente fixa. A sigla deixa de decidir.
- **Acesso e Rebaixamento:** sobem os 3 primeiros da B e caem os 3 últimos da A (eram 2 e 2).
- **Última Rodada:** os horários de cada Série se ajustam na véspera. Quem disputa o título da A
  joga por último, com o jogo do título às 18h.
- **Título garantido antes:** o Time é chamado de campeão na hora (Narrador e site). A taça, a
  estrela e a festa ficam para a última Rodada.
- **Salário:** 5 Moedas por Rodada da Liga (eram 10), para somar as mesmas 90 na Fase de Liga. Os
  prêmios por feitos e os Títulos não mudam.
- **Evolução:** metade do ganho de Habilidade por Partida da Liga, para a Temporada render o mesmo
  de hoje. Muda a simulação: sobe a versão.
- **Transferência:** uma por turno (até a Rodada 9 e da 10 em diante), sem acumular.

## Alternativas

- **Turno único (9 Rodadas):** recomendado pela duração e porque, numa simulação simples, o título
  chega aberto à última Rodada em 72% a 80% das vezes, contra 45% a 64% no turno e returno. O dono
  preferiu o turno e returno, mais justo.
- **Duas Rodadas por dia:** descartada. Dobraria os jogos e o uso diário da voz.
- **Jogo extra pelo título:** descartado. O empate total é raríssimo.

## Consequências

- Da Supercopa à última Rodada, a T5 vai de 01 a 25/01, contra cerca de uma semana no começo.
- Somem as Semifinais, a Final da Liga, os Amistosos desses dias e a votação do Craque da Final.
  Fica a do Craque da Temporada.
- A Briga, a cartela Chances e a Reta final passam a falar de título, acesso e queda.
- Mudam com prévia antes: tabela, páginas da Temporada e da História, cartelas do Resumo, Reels e
  falas do Narrador.

## Implementação

- Regras puras em `shared/src/pontosCorridos.ts` (`temPontosCorridos`). No banco,
  `SQL_RODADA_DECISIVA` diz qual Rodada decide a Liga: a Final até a T4, a última da Liga depois.
- O sorteio é uma conta feita com os placares da Série: ninguém sabe antes do último jogo, e o site
  e o worker chegam ao mesmo resultado.
- Na última Rodada, o jogo do líder fecha o dia da Série (A às 18h, B às 13h). O ajuste sai no job
  `resumo` da véspera e só mexe se nenhum jogo dela foi escalado.
- A votação da última Rodada é a do Craque da Temporada; ela não elege Craque da Rodada.
- O Salário dos dias da Copa e da Supercopa continua 10.
- Transferência: coluna `turno` (migração 052). O segundo turno começa no Corte do último jogo da
  Rodada 9.
- Evolução: VERSAO_SIM_T5 (29, com a Nota dos ADRs 0188 e 0189), só nas Partidas da Liga.
- Resumo: a cartela Chances mostra título e queda (A) e título e acesso (B), da Rodada 9 à 17. O título
  garantido ganha a cartela "Já é campeão!" uma vez, no dia em que é certo. Na última Rodada saem os
  campeões e a cartela "Sobe e desce".
- Briga (`shared/src/brigaCorridos.ts`, `renderer/src/brigaCorridos.ts`): cada Time fala do título
  enquanto pode ser campeão; depois, do acesso (B) ou da queda (A). Vale nas 3 últimas Rodadas e,
  antes delas, só no jogo que pode dar o título. No último jogo da Série, a conta usa o confronto
  direto e o sorteio. O campeão toma o lugar do Melhor em campo na tela do fim, como na Final.
- Site (`site/src/corridos.ts`): a placa do campeão aparece assim que o título é certo; na última
  Rodada, a Tabela mostra quem ainda briga e cada jogo diz o que vale (título, acesso, permanência).
