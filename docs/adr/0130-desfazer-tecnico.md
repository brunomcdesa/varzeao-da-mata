# ADR-0130: Desfazer o Técnico aprovado sem querer

**Status:** aceito (30/11/2026)

## Contexto

O goleiro e Capitão do Tatu pediu para ser Técnico pelo site sem querer e o pedido foi aprovado.
Pela regra do ADR-0111, quem pendura as chuteiras só volta a jogar na Janela da Temporada
seguinte, e o número da camisa ficou livre (ADR-0127). Não havia como voltar atrás.

## Decisão

- O workflow `tecnico` ganha a opção `desfazer` (só à mão, pelo dono): o Técnico do Time volta
  ao Elenco na hora, no mesmo Time e na mesma Posição, sem esperar a Janela. O Time fica sem
  Técnico e o Capitão volta a decidir.
- O número da camisa volta (o da última Escalação pelo Time) se ainda estiver livre; senão, a
  pessoa escolhe outro no site.
- Com `capitao`, a pessoa leva a faixa à mão de novo (como no workflow `capitao`).
- Não vale para quem nunca jogou (não há Jogador para voltar).
- A volta não é Inscrição nova: o Limite por Posição não barra, só aparece como aviso no log.

## Consequências

- O cargo fica registrado como `SAIU` com motivo `DESFEITO`.
- OVR, Habilidades, Carreira, Moedas e Itens seguem como estavam.
