# ADR-0194: Loja da T5

- **Situação:** aceita (16/12/2026). Fases 5 (abertura) e 6 (Rodada 4) da Loja, no esquema do
  ADR-0154. Nada muda na T4.

## Contexto

A T5 começa em janeiro. O Bruno quis Itens de verão, Itens novos do Técnico, comemorações novas,
a Faixa da T5 e mais um Item de Conquista, tudo aprovado em prévia.

## Decisão

- **Abertura da T5 (fase 5):**
  - Verão, só em janeiro (Item de época, ADR-0150), básicos (20): óculos escuros e protetor no
    nariz, no Encaixe novo **Rosto**, e chapéu de pescador, no Chapéu.
  - Faixa da T5, básica (20), só à venda na T5.
  - Técnico, no Encaixe novo **Na beira do campo**: cooler, básico (20), e guarda-sol, raro (100).
- **Rodada 4 da T5 (fase 6):**
  - Surfe e Selfie, raras (100).
  - Que frio! e Meditação, épicas (200): são as que existem hoje no futebol de verdade, por isso
    valem mais. O nome na Loja não cita jogador.
  - Coroa do Colecionador, épica (200), só para quem tem a Conquista Colecionador de taças
    (3 Títulos).
- As comemorações da T5 têm 6 quadros (eram 4 na T4) e cenário em volta: onda, clarão e corações,
  neve, anel de luz.
- Só visual: a simulação não muda.

## Consequências

- `quadroDaComemoracao` usa o `pulo` de cada quadro para subir o conjunto (surfe e meditação).
- A Loja do site desenha o que aparece atrás e na frente do boneco (`desenharPresente`).
- Ficaram de fora, desenhadas e não aprovadas: Nana neném, Pescaria, Braços cruzados e Flauta.
