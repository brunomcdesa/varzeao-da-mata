# Ritmo da Partida pelo jeito dos Times

Status: aceito pelo Bruno em 16/12/2026. VERSAO_SIM_T4 32 e VERSAO_SIM_T5 33. Vale a partir do próximo jogo escalado.

## Contexto
O ADR-0191 subiu o Ritmo mínimo de 6 para 14, mas manteve o sorteio de 6 a 34: tudo que saía abaixo virava 14, e 18% das Partidas ficavam no ritmo mais lento. Fora isso, o Ritmo quase não olhava os Times.

## Decisão
- **Sorteio de 14 a 28**, ainda com o meio saindo mais (média 21).
- **Postura:** cada Ofensiva soma 2 e cada Defensiva tira 2 (era 1).
- **Formação:** cada 4-3-3 soma 1 e cada 5-3-2 tira 1.
- **Clássico** soma 2. Amistoso entre rivais não conta como Clássico na simulação (ADR-0129).
- O resultado fica entre 14 e 34.
- **Posturas iguais** somam menos à chance dos ataques (Ofensiva +0,03, Defensiva −0,05), porque já aparecem no Ritmo. Sem isso, Ofensiva × Ofensiva passava de 6 gols por jogo (6,2 no ADR-0191).

Rejeitado pelo Bruno: a chuva deixar o jogo mais lento.

## Calibração
`scripts/calibrar-ritmo-onze.ts`, 3.000 Partidas, 70 × 70:

| Jogo | Lances | Um lance a cada (Ao Vivo de 8 min) | Gols | No mínimo |
|---|---|---|---|---|
| Equilibrada × Equilibrada | 37,8 | 12,7 s | 3,8 | 0,1% |
| Ofensiva × Equilibrada | 41,2 | 11,6 s | 5,1 | 0% |
| Ofensiva × Ofensiva | 44,8 | 10,7 s | 5,4 | 0% |
| Defensiva × Defensiva | 30,9 | 15,5 s | 2,4 | 20% |
| Clássico | 41,4 | 11,6 s | 4,1 | 0% |

Nenhuma combinação dá vantagem a um lado.
