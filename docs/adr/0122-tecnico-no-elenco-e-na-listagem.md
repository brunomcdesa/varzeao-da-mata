# ADR-0122: Técnico no Elenco e na listagem de Jogadores

**Status:** aceito (29/11/2026)

## Contexto

O Técnico (ADR-0111) fica fora do Elenco e, no site, aparecia só como um nome: uma linha no
cabeçalho do Time, a cartela da Escalação e uma página curta com "Abrir o Time". O boneco dele
existia só na beira do campo, nas Partidas. Quem procurava o Técnico na lista de Jogadores ou no
Elenco não achava, e a página dele não mostrava o boneco nem a Carreira, que ele guarda quando
pendura as chuteiras.

## Decisão

- **Elenco do Time:** o Técnico aparece no topo da aba Elenco, num grupo "Técnico", com a posição
  **TEC**, o boneco de agasalho (o mesmo da beira do campo, com os Itens da Loja do Técnico) e link
  para a página dele. Ele não entra na contagem do Elenco ("11 inscritos + Técnico"), na escalação
  provável nem na Força.
- **Listagem de Jogadores:** os Técnicos aparecem no fim de qualquer ordenação, com o selo TEC e
  "–" no OVR e nos números (eles não jogam). O filtro Posição ganha "Técnico", e o filtro de Time
  vale para eles. Não entram na comparação.
- **Página do Técnico:** o Card com TEC no lugar do OVR e o boneco de agasalho, "Técnico do Tatu
  desde…", a Sala de Troféus e os números de quando jogava (se jogou), além do "Deixar o cargo"
  para ele mesmo.
- **Dados:** o worker publica `tecnicos.json`, separado do `jogadores.json`. Cada Técnico vem com o
  mesmo formato de um Jogador (a Carreira se monta igual), mais `tecnicoDesde`, com `time` sendo o
  Time que ele treina e sem Capitão nem Cartões. O `jogadores.json` continua sendo só de quem joga.
  Antes de o arquivo existir, o site segue sem os Técnicos.

## Considered Options

- **Técnico dentro do `jogadores.json` com `papel: 'TECNICO'`:** rejeitada. Escalação provável,
  Força, Craque, rankings, comparação e as contagens de vagas tratam esse arquivo como "quem
  joga"; cada um teria que filtrar, e um esquecido mostraria o Técnico escalado ou no ranking.
- **Técnico com o OVR de quando jogava na listagem:** rejeitada. Ele não joga; o OVR parado
  misturaria quem não entra em campo nos rankings.
- **Contar o Técnico no Elenco:** rejeitada. O Elenco é a conta do Limite por Posição (ADR-0080),
  e o Técnico não ocupa vaga.
