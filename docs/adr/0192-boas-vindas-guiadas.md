# 0192 — Boas-vindas guiadas e Dicas da Liga

- Status: aceito (prévia aprovada pelo Bruno em 16/12/2026)
- Data: 2026-12-16

## Contexto

A Liga das Torcidas guia a criação do personagem em passos e tem uma caixa de mensagens dentro do app. No Varzeão, o Meu Personagem faz tudo numa tela só e não há um lugar que explique a Liga para quem acabou de chegar. Com a Conta da Liga (ADR-0190), a primeira entrada vira o momento natural de receber a pessoa.

## Decisão

- **Vale a partir da T5**, junto com a Conta (`contaDaLiga`). Antes disso, nada aparece.
- **Boas-vindas guiadas:** na primeira vez que um Jogador fica em uso na Conta (entrada com migração, código VZ ou link de Vínculo), o site leva a `#/boas-vindas`:
  1. Boneco (boneco, pele, cabelo, corte);
  2. Número da camisa (1 a 99, sem repetir no Time);
  3. Apelido (as regras do ADR-0014);
  4. Confira, e salva tudo num pedido de perfil só (o mesmo do Meu Personagem).
- **Quem já personalizou** (visual, número ou apelido) pula os passos e vai direto às Dicas.
- **"Fazer depois"** em todos os passos; o Meu Personagem mostra o atalho "Terminar as boas-vindas".
- **Dicas da Liga** (`#/dicas`, em Mais → Dicas da Liga): caixinha para reler, com as Dicas em `packages/shared/src/dicasDaLiga.ts`. Cada Dica tem a Temporada em que entrou (`desde`); na Temporada dela aparece como **NOVA** e primeiro. O menu Mais marca NOVA enquanto o aparelho não viu as Dicas da Temporada.
- **Aviso "Dicas novas"** no App: quando abre uma Temporada com Dica nova (já na Pré-temporada), às 10h de Brasília, uma vez por pessoa e por Temporada, para quem tem Avisos ligados.
- O estado (visto, adiado) fica no aparelho. Em outro aparelho, quem já personalizou cai só nas Dicas.

## Consequências

- Dica nova de cada Temporada entra em `DICAS_DA_LIGA` com `desde` = a Temporada; o resto é sozinho.
- Tipo novo de Aviso pessoal: `DICAS`.
