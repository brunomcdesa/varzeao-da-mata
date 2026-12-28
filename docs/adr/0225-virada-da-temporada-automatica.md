# 0225 — Virada da Temporada automática: Fim, Retrospectiva e Abertura

- Status: proposto (aguardando o OK do Bruno na prévia)
- Data: 2026-12-27

## Contexto

Todo fim de Temporada pedia dois Reels feitos à mão: o agradecimento e a abertura da próxima. Cada um era um arquivo novo, com data fixa na lista de Programados. O Bruno pediu os dois automáticos e, na T4, por ser fim de ano, uma retrospectiva de todas as Temporadas.

O código também tinha crescido por cópia: 15 roteiros quase iguais, uma função de gravar para cada um e um `if` por Reels no job.

## Decisão

- **Fim da Temporada**: às 20h do dia em que a Liga se decide (a Final até a T4; a última Rodada nos pontos corridos). Traz os números, os campeões, o artilheiro, o agradecimento e o convite para a Abertura.
- **Retrospectiva**: é o mesmo Reels, quando a decisão cai de 6/12 em diante e não cabe outra Temporada no ano. Mostra as últimas 4 Temporadas, os totais e os recordistas de toda a história.
- **Abertura**: às 21h do dia seguinte, depois que o Craque da Temporada cria a próxima. Séries, quem trocou de Série e os dias de Mundial, Supercopa, Copa e Liga vêm do banco. As novidades aparecem sem detalhe ("novo formato de Liga", "novidades em campo"), porque quem explica são os Reels de novidades. O Mundial vai pelo nome, porque o Reels dele sai antes (pedidos do Bruno em 28/12). Elas ficam em `NOVIDADES_DA_TEMPORADA` (`shared/src/virada.ts`): é a única coisa a escrever por Temporada, e sem nada a cartela some.
- Vale da virada T4 → T5 em diante.
- A borda chama o job toda noite, às 18h30, 19h, 19h30 e 20h. O job calcula as datas pelo banco e só grava no dia certo. O cron do GitHub é a reserva.
- Se ainda falta dado (Final no ar, Temporada não criada), espera a próxima tentativa. Passado o horário de publicar, o job falha, para o dono ver. Atrasado, ainda sai até 3 h depois.
- **Código**: um roteiro de cartelas, um gravador e um catálogo no renderer (`catalogoDosReels.ts`); no worker, um catálogo de Programados (`programados/catalogo.ts`) no lugar dos `if`; os scripts `postar-*` usam `postarReels.ts`.

## Consequências

- Adiar a última Rodada muda sozinho o dia dos dois Reels. Na T4, a Final conta como 2 dias depois dela; adiar só a Final exige gravar à mão.
- Os Reels antigos saem iguais: os quadros foram comparados antes e depois da limpeza.
- `VERSAO_SIM` não sobe: nada muda na simulação.
- Os Reels individuais de novidades continuam à mão, na lista de Programados.
