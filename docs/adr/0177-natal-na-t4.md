# ADR-0177: Natal na T4 (Arquibancada natalina e "Abrir presente")

- **Situação:** aceita (15/12/2026). Vale na T4.

## Contexto

O dono queria algo de Natal. Pelo calendário, o Natal cai no meio da Fase de Liga da T4, e não na
T5. A T4 já é grande, então o Natal é pequeno e só visual. Prévias aprovadas em 15/12/2026.

## Decisão

- **Arquibancada natalina:** nos jogos de 18 a 25/12 (dia do Apito Inicial, horário de Brasília),
  três em cada quatro torcedores usam gorro e a beira do campo ganha um pisca-pisca, que não
  passa por cima da faixa do Time. No gol, a tábua da torcida também ganha luzes e gorros.
  Vale no Reels, no Ao Vivo e no Replay, todo ano a partir de 2026.
- **Pisca lento:** cada lâmpada troca cerca de 0,7 s de Ao Vivo, sem piscar a tela.
- **Abrir presente:** comemoração de gol rara (100 Moedas), Item de época de dezembro (`mes: 12`,
  ADR-0150), já na abertura da T4 (fase 3). Quatro quadros: a caixa, chacoalha, a tampa voa e a
  taça sobe com confete. O Gorro de Natal continua na cabeça. Dura cerca de 1 s, como as outras.
- Na Loja, o ícone e o boneco mostram a caixa e a taça, e não só o gesto.
- Nada muda na simulação.

## Consequências

- A data sai do Apito Inicial (`ehJogoDeNatal`), sem campo novo no banco: o Replay fica igual
  para sempre, e as Partidas anteriores a 18/12/2026 não mudam.
- Outra festa na Arquibancada pode seguir o mesmo caminho.
