# ADR-0140: o ex-Técnico volta ao Time ou fica Sem Time

- **Situação:** aceita (02/12/2026).

## Contexto

Pela ADR-0111, quem pendura as chuteiras para ser Técnico só volta a jogar na Janela de uma
Temporada seguinte. Quando a pessoa deixava o cargo antes disso (pedido no site, inatividade ou o
dono tirando), ela continuava com `papel = 'TECNICO'`, mas sem cargo: saía do `jogadores.json` e
do `tecnicos.json` e sumia do site. O `ENTRO` e o `inscrever-jogador` respondiam `TECNICO_FORA`.
O `tecnico` com "desfazer" só funciona com o Técnico atual do Time, então também não servia.
Foi o que aconteceu com o @wallx_dantas22 em 02/12.

## Decisão

- Ao deixar o cargo por pedido (`PEDIU`), inatividade (`INATIVO`) ou pelo dono (`TIRADO`), quem já
  jogou volta na hora ao Time em que jogava (o da última Escalação; sem Escalação, o `time_id`
  guardado) e à mesma Posição, se ela tiver vaga no Limite por Posição. O número da camisa volta
  se ainda estiver livre.
- Sem vaga, a pessoa fica **Sem Time**: fora do Elenco e sem cargo, mas na listagem do site
  (`sem-time.json`) com OVR e Carreira. O dono a coloca num Time com o `mover-jogador`, que passa
  a aceitar quem está Sem Time.
- O `ENTRO` de quem está Sem Time continua parado até a Janela seguinte (ADR-0111).
- Quem nunca jogou só perde o cargo, como antes.
- Mudar de Time como Técnico (`MUDOU_DE_TIME`) e o "desfazer" (ADR-0130) não mudam.

## Consequências

- Ninguém que já jogou some do site ao deixar o cargo.
- Quem já estava sem cargo antes desta mudança (como o @wallx_dantas22) aparece como Sem Time na
  próxima coleta e pode voltar pelo `mover-jogador`.
