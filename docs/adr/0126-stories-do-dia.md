# ADR-0126 — Stories do dia

Status: aceito (30/11/2026)

## Contexto
O dono quer artes de Stories para chamar a galera para os jogos do dia, marcando os perfis dos
Times, e uma arte com as vagas livres por Posição, que também mostra onde a Liga está lotando
(base para a Expansão, ADR-0093).

## Decisão
- Comando `pnpm liga stories-do-dia [--dia AAAA-MM-DD] --previa pasta` e workflow à mão
  `stories-do-dia`, que deixa as imagens no artefato da execução. Só lê o banco: nada é postado.
- Três Stories (JPEG 1080 × 1920, no visual dos destaques do perfil, ADR-0109):
  - **Jogos de hoje**: as Partidas do dia (horário de Brasília) em lista, borda dourada no Clássico.
  - **Próximo jogo**: um por Partida, escudos grandes, horário, Grupo/fase e o Clássico, com uma
    faixa livre para as menções aos perfis dos Times.
  - **Vagas abertas**: um por Grupo (T2) ou Série (T3 em diante). Vaga livre = Limite por Posição
    (ADR-0080) menos o Elenco atual; banido não conta. Posição sem vaga aparece como CHEIO.
- Dia sem jogo gera só as Vagas. O log também lista as vagas e o total da Liga.

## Consequências
Postar continua manual (as menções aos perfis dos Times são stickers do próprio Instagram).

## Adendo (02/12/2026)
- **Amistoso** (ADR-0129) entra na mesma lista dos jogos oficiais (sem arte separada) e fica apagado: na lista, fundo escuro, horário e nomes em cinza e selo
  "AMISTOSO"; no Próximo jogo, placa escura "AMISTOSO". Jogo oficial tem borda e horário dourados
  e o selo da fase ("COPA · FINAL", "RODADA 3"), com o nome do Clássico ao lado quando houver.
- **Decisivos**: Semis ou Final da Copa e do Mata-mata juntas num Story só.
- **Chave**: antes de a fase anterior acabar, as Semis aparecem como "Vencedor de A ou B".
