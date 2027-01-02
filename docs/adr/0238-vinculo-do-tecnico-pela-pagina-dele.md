# ADR-0238: Vínculo do Técnico pela página dele

**Status:** aceito (01/01/2027)

## Contexto

O Técnico fica fora do `jogadores.json` (ADR-0122). A página dele não tinha o convite para vincular
e a borda respondia "Jogador não encontrado". Quem já era Técnico e queria pôr o @ na Conta da Liga
(ADR-0190), ou usar outro aparelho sem Conta, só conseguia com o Link de Vínculo do dono (ADR-0082).

## Decisão

- A página do Técnico ganha o mesmo bloco de Vínculo do Jogador: código na DM, uma vez só, e
  "Usar este Técnico" quando o @ já está na Conta. Vinculado, mostra o atalho para o Meu Time, sem
  Transferência nem Posição.
- A borda procura o @ no `jogadores.json` e depois no `tecnicos.json`. A prova continua igual: o
  código tem que vir da DM do próprio @.
- Na Minha conta, o Técnico aparece como "Técnico · Time", sem Posição nem OVR.
- O Técnico não passa pelas Boas-vindas guiadas (ADR-0192), que são de quem joga.

## Considered Options

- **Só o Link de Vínculo do dono:** rejeitada. Depende do dono a cada pedido.
