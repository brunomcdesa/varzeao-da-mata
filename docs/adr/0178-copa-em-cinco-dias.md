# ADR-0178: Copa de 20 em 5 dias

- Status: aceito
- Data: 2026-12-15

## Contexto
Com 20 Times (ADR-0093), a Copa cabia em 3 dias: Repescagem e Quartas no dia 2, Semifinais e Final no
dia 3. Quem vinha da Repescagem jogava as Quartas poucas horas depois, e a Final saía no mesmo dia das
Semifinais, sem tempo para a torcida acompanhar. O dono quis cada etapa num dia.

## Decisão
- Uma etapa por dia: Fase do Clássico (9h às 18h), Repescagem (17h e 18h), Quartas (15h às 18h),
  Semifinais (17h e 18h) e Final (18h). Os outros horários ficam para os Amistosos (ADR-0129).
- Vale já na T4, com a Copa em andamento: a Fase do Clássico foi em 15/12/2026 e a Final fica em 19/12.
- A Fase de Liga começa no dia seguinte à Final da Copa. Na T4, passa de 18/12 para 20/12, pelo
  workflow `mudar-inicio-da-liga`; a Final da T4 vai de 28 para 30/12.
- No banco, a Fase do Clássico segue na Rodada 101, e as outras etapas usam 104 a 107. As Rodadas 102 e
  103 continuam só da Copa de 16, e os nomes dos dias da T3 não mudam.
- A Copa de 16 continua em 3 dias.

## Consequências
- A Temporada com 20 Times cresce 2 dias, com mais 2 dias de Amistosos (e de voz do Gemini).
- As trocas de Time seguem fechadas até a Final da Copa (ADR-0166), agora por mais 2 dias.
