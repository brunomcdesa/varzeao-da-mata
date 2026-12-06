# ADR-0127: O Técnico não veste camisa

**Status:** aceito (30/11/2026)

## Contexto

Quem pendura as chuteiras (ADR-0111) continua em `jogador_todos` com o Time e o número da camisa.
A visão `jogador` esconde o Técnico, então a checagem de camisa da Transferência, do perfil e da
Troca casada achava o número livre, mas o índice `jogador_camisa_unica` ainda contava o Técnico.
Quem chegava ao Time com o mesmo número (Convite aceito, no caso do 5 da Onça) quebrava a transação
e o coletar falhava toda vez no mesmo pedido, travando os pedidos seguintes e a publicação do site.

## Decisão

- O Técnico não tem número: ao virar Técnico (ou mudar de Time como Técnico), o número fica vazio.
- A migração 040 libera o número dos Técnicos que já existem.
- Quem volta a jogar escolhe um número de novo no site.

## Consequências

- O número fica livre para o Elenco do Time na hora em que o Jogador pendura as chuteiras.
- O coletar destrava sozinho: o pedido que falhava é aplicado na próxima coleta.
