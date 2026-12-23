# 0217 — OVR geral do Time e OVR da escalação provável

- Status: proposto (pedido do dono, aguarda aprovação da prévia)
- Data: 2026-12-23

## Contexto

O OVR no topo da Página do Time era o da escalação provável (ADR-0028). Mudava a cada rodízio e ficava longe do campinho que ele descrevia.

## Decisão

1. No topo da Página do Time e na página Times, o OVR é o **geral**: a média de todo o Elenco, no total e por setor. Não olha rodízio, suspensão, Formação nem limite de Inscrição. Setor sem ninguém vale o Jogador da Base (55).
2. O OVR da escalação provável fica junto do campinho, na aba Escalação, e acompanha a Formação, os fixados e a Presença (ADR-0216). Vaga da Base conta 55.
3. A "Força em campo" da Partida não muda.

## Consequências

- O OVR do topo só muda quando o Elenco muda ou alguém evolui.
- Num Elenco com poucos inscritos, as vagas da Base não pesam no OVR geral; pesam no da escalação provável.
- Substitui o item "Times e Página do Time" do ADR-0028.
