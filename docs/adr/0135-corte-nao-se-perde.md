# ADR-0135: o disparo do Corte não se perde

- **Situação:** aceita (01/12/2026).

## Contexto

Em 01/12 a Partida das 11h não foi escalada. Às 10h25 a borda não disparou os jobs escalar e
partida (a coleta das 10h17 e das 10h27 saiu normal), e o cron de reserva do GitHub também não
rodou no horário (ele chega a atrasar horas). Os dois foram disparados
à mão às 10h46.

O relógio da borda (ADR-0038) só disparava no minuto :25 exato, e usava a hora em que o Worker
acordou, não a do gatilho. Um gatilho pulado ou atrasado para o :26, ou uma recusa do GitHub
naquele minuto, perdia o jogo da hora inteiro. A coleta não sofre disso porque repete a cada 10
minutos; o Corte é uma vez por hora.

## Decisão

- A borda usa a hora do gatilho (`scheduledTime`), não a de quando acordou.
- escalar e partida têm janela de :25 a :29. Cada minuto da janela tenta de novo até o GitHub
  aceitar; o disparo aceito fica marcado na AGENDA (`disparo/<job>/<AAAA-MM-DDTHH>`, 3 h) e não
  se repete na mesma hora.
- O cron do GitHub continua de reserva. Os jobs são idempotentes e têm grupo de concorrência, então
  um disparo a mais não escala duas vezes.

## Consequências

- Uma falha isolada da borda ou do GitHub atrasa o Corte em até 4 minutos, em vez de perder o
  jogo. O escalar espera o Corte das :30 de qualquer jeito.
- Se a borda ficar fora do ar a janela inteira, o jogo ainda depende do play manual.
