# 0218 — Mudança de Posição no próprio Time não é Transferência

- Status: proposto (pedido do dono, espera a prévia)
- Data: 2026-12-24

## Contexto

Pela ADR-0012, mudar só de Posição gastava a mesma troca de mudar de Time: um lateral que queria virar ponta ficava sem Transferência, e na Copa nem podia pedir. O aceite do Técnico (ADR-0111) já não valia para o próprio Time.

## Decisão

1. Mudar de Posição no próprio Time não gasta a Transferência, não pede aprovação e não tem limite de vezes.
2. Vale enquanto houver Temporada (Pré-temporada ou em andamento), inclusive na Supercopa, na Copa e no Mata-mata: o motivo de fechar as trocas é ninguém jogar por outro Time.
3. O Limite por Posição (ADR-0080) continua: sem vaga, não muda. Mesmo Time não entra na Fila.
4. O OVR se mantém e as Habilidades são refeitas para a Posição nova (ADR-0030). O site avisa antes de confirmar. Vale a partir do próximo Corte.
5. A Especialização que não existe na Posição nova sai, e dá para escolher outra na hora.
6. No site, "Posição" vira um bloco próprio, separado de "Transferência".
7. A mudança continua gravada em `transferencia`, com `gratis`. Quem gastou a troca só com Posição na Temporada de agora recebe ela de volta (migração 057).

## Consequências

- A Transferência fica só para troca de Time.
- Quem vai e volta de Posição não recupera as Habilidades de antes: elas são refeitas a cada mudança.
- Se alguém abusar mudando a cada jogo, dá para limitar a uma por Rodada depois.
