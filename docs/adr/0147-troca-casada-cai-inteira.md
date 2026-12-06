# ADR-0147: Troca casada que não passa inteira cai inteira

- **Situação:** aceita (04/12/2026).

## Contexto

A Troca casada (ADR-0111) faz duas Transferências em sequência: o primeiro Jogador vai para o
Time do segundo e depois o segundo vai para o Time do primeiro. Se a primeira metade não
passava, a troca caía com aviso. Se a segunda não passava (por exemplo, o segundo Jogador já
tinha gastado a Transferência da Temporada enquanto a troca esperava o prazo), o código lançava
um erro. A transação dos prazos era desfeita, a troca continuava ABERTA e o coletar quebrava
de novo a cada execução, sem publicar o site (caso da Troca casada 16, de 03/12 a 04/12/2026).

## Decisão

- A Troca casada acontece inteira ou não acontece. As duas metades correm dentro de um ponto de
  salvamento; se qualquer uma não passar, tudo volta: ninguém muda de Time e ninguém gasta a
  troca.
- A troca fica CAIU e os dois Jogadores recebem o aviso. Quando o motivo é a troca já usada, o
  aviso diz "um dos dois já tinha usado a troca", porque pode ter sido o outro.
- Um problema numa Troca casada nunca mais trava o coletar.
