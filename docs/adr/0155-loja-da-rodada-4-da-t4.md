# ADR-0155: Loja da Rodada 4 da T4

- **Situação:** aceita (07/12/2026). Vale a partir do dia da Rodada 4 da Fase de Liga da T4
  (fase 4 da Loja, ADR-0154). Nada muda na T3.

## Contexto

Segunda metade do catálogo novo da T4, desenhada em prévias. As comemorações foram refeitas uma
vez e o "Imitar o bicho" duas: no boneco de 12 × 16 os gestos de bicho ficavam parecidos, e a
saída aprovada foi gesto + efeito do bicho em volta do boneco.

## Decisão

- **Preço Épico:** 200 Moedas, para o Rastro de fogo e os Itens de Conquista.
- **Comemorações novas (raras, 100):** Coraçãozinho, Pedir silêncio, Continência e Arqueiro, em
  4 quadros cada (o último segura até o fim do gol).
- **Imitar o bicho (rara, 100):** um gesto por Time, com efeito em volta, em 3 quadros (Onça:
  garra e arranhão; Leão: juba e rugido; Capivara: senta com laranja; Tatu: vira bolinha;
  Tamanduá: abração; Preguiça: espreguiça com Zzz; Sagui: pulinho agitado; Tucano: bicão;
  Arara: asas e penas; Coruja: olhão na noite; Jacaré: bocão e respingo; Sucuri: serpenteia;
  Lobo-guará: uiva pra lua; Boto: salta do rio; Tartaruga: entra no casco; Besouro: zumbe).
  Vale o Time de quem marcou naquela Partida. Time ainda sem gesto (os guardados para a
  Expansão) comemora de braços para cima até ganhar o seu.
- **Rastro de fogo (épico, Encaixe novo "Rastro do gol"; mudou na ADR-0224):** só no chute que vira gol, de quem
  tem o Item, no Reels, no Ao Vivo e no Replay. Nos outros chutes, o rastro branco de sempre.
- **Itens de Conquista (épicos):** só compra quem já tem a Conquista (ADR-0090):
  Chuteira do Artilheiro (Artilheiro de raiz, 20 gols), Faixa do Campeão (Campeão, 1 Título) e
  Luva da Muralha (Muralha, jogo sem sofrer gol; só goleiro).
- Os quadros aprovados ficam em `renderer/src/comemoracoesT4.ts`, gerados das prévias.
- Só visual: a simulação não muda.

## Consequências

- `quadroDaComemoracao` recebe o Time (para o bicho) e pode devolver o efeito do quadro.
- O estado do quadro ganha `golDe` (quem chutou no lance que vira gol), para o Rastro de fogo.
- Os 12 Times guardados (Série B e Expansão) ganharam o gesto próprio depois, aprovado em prévia: Quati fuça, Gambá tampa o nariz, Jabuti come folha, Teiú mostra a língua, Ariranha pesca, Anta esguicha, Seriema bate cobra, Bugio urra, Gato lambe a pata, Rato pega o queijo, Escorpião abre as pinças, Aranha estica as pernas. Todo Time dos 28 tem gesto.
