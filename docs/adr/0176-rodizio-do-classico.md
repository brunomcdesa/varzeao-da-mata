# 0176 — Rodízio do Clássico na Copa

- Status: aceito
- Data: 2026-12-14

## Contexto

A Fase do Clássico (ADR-0093) era uma lista fixa: os segundos Clássicos (Onça × Leão, Capivara × Sucuri…) mais Gato × Rato e Escorpião × Aranha. Toda Copa repetia os mesmos 10 jogos. O dono quer que os Clássicos da Copa mudem de uma Copa para outra, sem deixar de ser Clássicos de verdade.

Cada Time dos 20 da Copa tem exatamente 2 rivais em `CLASSICOS`. Os rivais formam 3 ciclos (dois de 8 Times e um de 4), e cada ciclo só tem 2 jeitos de juntar todo mundo em Clássicos: os originais ou os segundos.

## Decisão

- **Rodízio do Clássico:** da T5 em diante, a Fase do Clássico alterna a cada Copa. Temporada ímpar joga os originais (Capivara × Onça, Tatu × Tamanduá, Preguiça × Sagui, Tucano × Arara, Jacaré × Sucuri, Lobo-guará × Leão, Boto × Tartaruga, Coruja × Besouro, Gato × Escorpião, Rato × Aranha). Temporada par joga os segundos, como hoje.
- **A Copa da T4 não muda:** já está no calendário com os segundos.
- Continua valendo tudo do Clássico (dobro na Habilidade e no teto, Rei do Clássico, prioridade da Resenha).
- A ordem dos horários segue a lista (`FASE_DO_CLASSICO_ORIGINAL` em `shared/src/copa.ts`); o mandante continua pela regra da Copa.
- O site mostra o nome do Clássico pelo jogo criado; antes disso, pela lista da Temporada.

## Considered Options

- **Sortear por ciclo de rivais pela semente:** rejeitada. Pode repetir a Copa anterior.
- **Sorteio livre:** rejeitada. A fase deixaria de ser de Clássico.
- **Terceiro rival por Time:** rejeitada por agora. Mexe também na Fase de Liga.

## Consequências

- Na T5, os Clássicos originais podem acontecer na Copa e de novo na Fase de Liga, quando os dois estão na mesma Série.
- A Copa de 16 Times (Oitavas de Clássico) não entra no rodízio: não é mais usada.
