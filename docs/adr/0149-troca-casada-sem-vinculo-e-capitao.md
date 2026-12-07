# ADR-0149: Troca casada sem Vínculo precisa de quem responda; o Capitão recusa na própria Posição

- **Situação:** aceita (05/12/2026). Ajusta o ADR-0111 e o ADR-0124.

## Contexto

Pelo ADR-0124, o aceite de quem não tem Vínculo já conta na proposta da Troca casada, e sem
recusa dos Times ela acontece no prazo. Num Time sem Técnico e sem Capitão com Vínculo, ninguém
pode recusar. Qualquer Técnico podia trocar o seu pior Jogador sem Vínculo pelo melhor sem Vínculo
desse Time, e a troca passava sozinha (caso relatado em 04/12/2026).

O ADR-0111 também dizia que a Troca casada na Posição do Capitão não passa por ele. O painel mostrava
o botão Recusar mesmo assim, e o clique respondia "não é sua para responder". O Time não tinha
como segurar o Jogador.

## Decisão

- **Sem Vínculo e sem ninguém que responda:** a Troca casada não pode ser proposta se um dos
  Jogadores não tem Vínculo e o Time dele não tem quem decida (Técnico ou Capitão com Vínculo).
  A proposta volta com o motivo e nada fica aberto.
- **Capitão na própria Posição:** ele pode **recusar** a Troca casada. Aceitar continua fora do
  alcance dele: sem recusa, vale o prazo. Se ele tentar aceitar, a resposta explica isso.
- O resto do ADR-0124 continua: com alguém que possa recusar, o aceite de quem não tem Vínculo
  segue contando na proposta.

## Considered Options

- **Deixar a troca expirar no prazo:** dava o mesmo efeito, mas a proposta ficaria aberta sem
  chance de passar. Barrar na hora é mais claro para quem propõe.
- **Passar só com OVR parecido:** rejeitada pelo dono.
- **Mandar para o dono aprovar:** rejeitada; trabalho manual.
- **Esconder o botão do Capitão:** rejeitada; o Time ficaria sem defesa na Posição do Capitão.
- **Convite para quem não tem Vínculo num Time sem quem decida** (o mesmo furo, de mão única):
  fica para depois.
