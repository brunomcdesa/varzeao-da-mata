# ADR-0153: Uniforme montado pelo Time

- **Situação:** aceita (05/12/2026). Vale a partir da Pré-temporada da T4. Nada muda na T3.

## Contexto

Hoje cada Time tem duas cores fixas no código (primária e secundária) e a camisa é sempre a
mesma, com a faixa no meio. Quando as camisas se confundem, o visitante ganha um segundo
uniforme automático (ADR-0019). A ideia é deixar o próprio Time escolher o uniforme.

## Decisão

- **Quem monta:** o Técnico; sem Técnico, o Capitão do próximo jogo. O resto do Elenco vê o
  uniforme na aba **Uniforme** da página do Time.
- **Montador guiado**, no site e no App:
  - **Uniforme 1:** a principal é sempre a cor do escudo. O Time escolhe o **modelo** e, numa
    paleta fechada de 18 cores, a 2ª cor, o calção e o meião.
  - **Uniforme 2:** principal livre na paleta, bem diferente da do Uniforme 1. É o que entra
    quando as camisas se confundem. Sem montar, fica o automático de sempre.
  - **Goleiro:** uma cor da paleta, sempre lisa, com a luva na cor do escudo e bem diferente
    da camisa do Time. Sem escolher, as cores invertidas de sempre.
- **Modelos:** Clássica (a de hoje), Lisa, Listras em pé, Listras deitadas, Faixa diagonal,
  Meio a meio e Mangas e gola.
- **Costas lisas:** de costas, com número, o miolo da camisa fica liso na cor principal, para o
  número ler. O desenho aparece nas mangas.
- **Quando troca:** a qualquer hora, sem aprovação do dono. Vale a partir do próximo jogo
  escalado e fica congelado na Escalação, como os Itens: Replay antigo nunca muda.
- **Travas automáticas:** cores só da paleta (ou do escudo), 2ª cor diferente da principal,
  Uniforme 2 e goleiro bem diferentes do Uniforme 1. Com a principal fixa no escudo, um Time
  não fica igual a outro.
- **Veto do dono:** o workflow `vetar-uniforme` volta o uniforme ao de antes da última troca
  (sem troca anterior, ao de sempre). É para uniforme que imite clube real.
- **Começo da T4:** todo Time começa com o uniforme de sempre (Clássica, cores do escudo).
- **Aviso no App:** quem tem aparelho no Elenco (e o Técnico) recebe "tem uniforme novo".
- Só visual: a simulação não muda e a `VERSAO_SIM` fica.

## Consequências

- O site manda o uniforme numa escolha `UNIFORME` com um código curto (modelo e uma letra por
  cor). O worker valida de novo; a borda só confere o formato.
- Duas tabelas: `uniforme_do_time` (o de agora e o anterior, para o veto) e
  `uniforme_na_partida` (o congelado na Escalação; só de quem já montou).
- O Patrocinador da T4 (ADR-0108) vai na frente da camisa, por cima de qualquer modelo.
