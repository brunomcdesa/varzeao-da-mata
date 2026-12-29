# Técnico obrigatório e bônus tático

A partir da T4, o Técnico passa a valer a pena: sem Técnico o Time joga no padrão, e com Técnico ele ganha uma vantagem que só o Técnico tem. Antes, o Capitão decidia tudo o que seria do Técnico quando o Time não tinha um (ADR-0111), e ainda jogava. Quem tinha Capitão não precisava de Técnico.

## Decisão

- **Vale só da T4 em diante** (`temTecnicoObrigatorio`, em `@liga/shared`). Na T3 o Capitão segue decidindo sem Técnico e sugerindo com Técnico, como antes, e a simulação não recebe `tecnicoDecidiu`. O painel do site recebe `tecnicoObrigatorio` do worker e, até a T3, mostra o painel antigo.
- **Anúncio:** Reels de Novidades `T4_TECNICO` (`novidades-t4-tecnico`), 1/4 da série da T4, domingo 13/12 às 10h de Brasília, antes do Uniforme (12h), da Loja (14h) e da Loja 2 (16h).
- **Só o Técnico decide o Plano:** Postura, Formação e titulares fixados, e também os Pedidos de Transferência, os Convites, a Troca casada, a Fila e o Uniforme. Sem Técnico, `quemDecide` devolve ninguém: o Time joga Equilibrado, na Formação padrão e sem fixados, e Pedido e Convite valem as regras automáticas de antes (troca direta).
- **A Sugestão do Capitão acaba.** Técnico que não decide até o Corte deixa o Time no padrão naquele campo.
- **O Capitão continua com o que é de campo** (ADR-0112): Batedores, cobradores de escanteio, Chamada da Presença, Marcação individual, Grito da Temporada e Braçadeira.
- **Bônus tático (VERSAO_SIM_T3 24):** as Posturas formam um ciclo, Ofensiva vence Equilibrada, que vence Defensiva, que vence Ofensiva. O Time com Técnico que decidiu a Postura e escolheu a que vence a do rival soma 0,02 à chance dele em todo duelo (ataque e defesa). Time sem Técnico, ou com Técnico que não decidiu, nunca ganha o bônus, mas também não perde nada. Os dois lados não ganham ao mesmo tempo, porque o ciclo é antissimétrico.
- **Calibração** (12.000 Partidas por par, 70 × 70): o bônus de 0,02 muda a chance de vitória em +3,1 pp (Ofensiva × Equilibrada), +4,1 pp (Equilibrada × Defensiva) e +3,7 pp (Defensiva × Ofensiva). 0,01 dá de +1,5 a +2,1 pp, e 0,03 passa de +5 pp. Meta: 3 a 5 pp.
- **A simulação só vê o bônus com `t3.tecnicoDecidiu`.** Sem o campo, a Partida sai igual à versão 23.

## Consequences

- Todo Time quer um Técnico, e quem o tem precisa decidir a Postura até o Corte para ganhar o bônus.
- Time sem Técnico fica previsível (Equilibrado, Formação padrão), mas não é punido.
- O Capitão deixa de ter o painel de Plano, Uniforme e Pedidos; no site, o painel de quem não é Técnico vira só leitura (prévia antes de aplicar).
- No painel do Jogador, da T4 em diante, o Capitão só vê a escolha dos Batedores; os formulários de Postura e Formação ficam só com o Técnico, na página do Time (29/12/2026).
- Aprovar Técnico continua manual (ADR-0121). Um código de confirmação por comentário no Instagram tira o dono desse passo e fica para uma etapa seguinte.
- Postura decidida por Técnico que deixou o cargo depois continua valendo naquele jogo.

## Considered Options

- **Penalizar o OVR do Time sem Técnico:** rejeitada; desequilibra a Liga e não tem nada de futebol.
- **Técnico Interino (bot) com tática fixa:** rejeitada; na prática é o padrão com outro nome.
- **Bônus fixo para quem tem Técnico:** rejeitada; não dá o jogo de ler o rival.
- **Três Táticas novas (Ataque Total, Retranca, Contra-ataque) em cima da Postura:** adiada; é a mudança maior, e o ciclo de Posturas já entrega o pedra-papel-tesoura.
