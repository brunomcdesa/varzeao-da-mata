# ADR-0146: Copa e Supercopa na História e na página da Temporada

- **Situação:** aceita (03/12/2026).

## Contexto

O liga.json já trazia o campeão, o vice e a Final da Copa (ADR-0088) e da Supercopa (ADR-0118)
em cada Temporada, mas o site não mostrava nada disso: a História e a galeria "Títulos por Time"
só contavam o Título da Liga, e a página da Temporada não dizia nada sobre a Copa, que faz parte
da Temporada.

## Decisão

- **História, card de cada Temporada:** ordem Liga → Copa → Supercopa. Logo depois do Vice da
  Liga entram "Campeão da Copa" (escudo e a Final como link, com pênaltis) e "Vice da Copa"; o
  mesmo para a Supercopa (o jogo único no lugar da Final). Só aparecem quando já há campeão.
- **Galeria "Títulos por Time":** conta Liga, Copa e Supercopa, com taça dourada (Liga), bronze
  (Copa) e prata (Supercopa), nas cores das estrelas do escudo. Legenda "T1, T2 · Copa T3 ·
  Supercopa T4". Ordem dos Times: mais Títulos da Liga, depois da Copa, depois da Supercopa;
  empate vai para quem ganhou o primeiro antes. A Supercopa entra mesmo sem estrela no escudo.
- **Página da Temporada:** um card por competição ao lado do Líder/Campeão. Com campeão: escudo,
  Final e vice. Em andamento: a taça e a etapa da vez, com link para Jogos › Copa (na Supercopa,
  para a Partida). O campeão só aparece depois do fim do Ao Vivo da Final, pelo relógio de quem vê.
- A Supercopa (T4) fica pronta já: aparece sozinha quando houver a primeira.
- O escudo grande dos cards de Líder/Campeão reserva o espaço da estrela, para ela não invadir o
  rótulo de cima.

## Consequências

- Só o site muda; o worker já exportava tudo. Regras em `packages/site/src/temporada.ts`
  (`tacasDaTemporada`, `titulosPorTime`, `legendaDosTitulos`), com teste em `test/titulos.test.ts`.
