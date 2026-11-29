# ADR-0124: quem não tem Vínculo também é trazido pelo Técnico

**Status:** aceito (29/11/2026)

## Contexto

O Convite e a Troca casada (ADR-0111) exigiam Vínculo dos Jogadores, porque o aceite é dado
pelo site. Muitos Jogadores nunca vincularam. Na prática, eles ficavam fora do mercado: o Técnico
não conseguia trazê-los nem trocá-los, o que atrapalhava os Times ativos. Quem não tem Vínculo só
mudava de Time pedindo, com TRANSFERIR no comentário.

## Decisão

- **Convite para quem não tem Vínculo:** é enviado normalmente e, sem resposta até o prazo (24
  horas, ou até o Corte se vier antes), **vale como aceito**: o Jogador vem para o Time, usando a
  troca dele, pelas regras de sempre (vaga, Copa, troca já usada). É guardado na hora do Convite
  (`convite.sem_aceite`); se ele vincular antes do prazo, ainda pode recusar.
- **A trava do Time de origem:** quem decide no Time do Jogador (o Técnico, ou o Capitão com
  Vínculo sem Técnico) recebe um Aviso e vê, em Contratações, "Querem levar do seu Time", com
  **Segurar** (o Convite cai, o Jogador fica e não gasta a troca) e **Liberar** (a transferência
  acontece na hora). Sem resposta até o prazo, vale como liberado. Time sem ninguém que decida: vale
  só o prazo. Sem limite de quantas vezes o Time segura (`convite.time_origem`).
- **Troca casada com quem não tem Vínculo:** o aceite dele já conta na hora da proposta. Os Times
  continuam podendo recusar até o prazo; sem recusa, a troca acontece.
- **Jogadores disponíveis (ADR-0123):** passam a incluir quem não tem Vínculo, marcado "sem
  Vínculo", e não só quem tem. Na página de outro Time, o Convidar marca "sem Vínculo: não precisa
  aceitar" e "já usou a troca"; a Troca casada oferece qualquer um do Time na mesma Posição.
- Quem não tem Vínculo e tem aparelho com Avisos ligados não existe (o Aviso pessoal depende do
  Vínculo): ele só fica sabendo pelo site.

## Considered Options

- **Convite valendo na hora, sem prazo:** rejeitada. O Técnico puxaria alguém de surpresa; com o
  prazo, o Time de origem pode segurar e quem vincular a tempo ainda pode recusar.
- **Trava com limite (1 por Janela, ou só para quem joga):** deixada para depois; começa sem
  limite.
- **Pedido ao dono (o dono confirma com o Jogador e move):** rejeitada pelo dono. Trabalho manual
  para cada caso.
- **Aceite por comentário no Instagram:** rejeitada. Depende de a pessoa ver e comentar, o que
  quem não vincula também não costuma fazer.
- **Só incentivar o Vínculo:** não resolve quem não entra mais no site.
