# 0201 — Novato estreia no Amistoso

- Status: aceito
- Data: 2026-12-18

## Contexto

Quem se inscreve depois da Janela só joga a partir da Fase de Liga (Copa, ADR-0088) ou da próxima Temporada (Mata-mata, ADR-0057). O corte valia também para o Amistoso do dia, e o Time que já saiu da Copa ou do Mata-mata deixava o novato no Elenco sem jogar.

## Decisão

- O Amistoso (ADR-0129) não tem corte de inscrição: o novato estreia nele, desde que tenha se inscrito até o Corte do próprio Amistoso.
- Vale na Copa e no Mata-mata, para qualquer Time que jogue Amistoso, inclusive o que ainda está na disputa e folga no dia.
- Os jogos oficiais mantêm a trava (ADR-0057 e ADR-0088).
- Vale já nas Escalações da T4. Não mexe na simulação (sem subir `VERSAO_SIM`); Partida já jogada não muda.

## Consequências

- `fimDaInscricaoNaPartida` devolve `null` para Amistoso; o painel do Técnico (`novatosDaPartida`) segue a mesma conta.
