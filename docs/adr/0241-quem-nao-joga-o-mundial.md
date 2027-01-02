# 0241 — Quem não joga o Mundial fica explícito

- Status: pronta na branch; tela aguardando aprovação da prévia
- Data: 2027-01-02

## Contexto

No Mundial e na Supercopa só joga o Elenco do fim da Temporada anterior (ADR-0118 e ADR-0211). A
Escalação já cumpria isso, mas ninguém avisava: o site não marcava quem chegou depois e ainda o
punha na Escalação provável, porque usava a conta do Mata-mata com a Fase de Liga que nem começou.

## Decisão

- A regra não muda. `liga.json` passa a dizer até quando a inscrição vale
  (`travaDaSupercopa.inscritosAte`) e quem ainda está no Mundial (`noMundial`).
- **Elenco:** selo "Não joga o Mundial" (ou a Supercopa, ou nenhum dos dois).
- **Escalação provável:** deixa essas pessoas de fora e diz os nomes embaixo.
- **Página do Jogador:** o mesmo aviso.
- **Comentário de Inscrição:** a resposta já diz que não joga o Mundial e que estreia na Copa.
- **Painel do Técnico:** quem não pode ser fixado aparece com "estreia na Copa" (dizia "na próxima
  Temporada").
- O aviso some quando o Time é eliminado, no fim do Ao Vivo, junto com a trava (ADR-0239).

## Consequências

- Troca de Time não precisa de aviso: ninguém entra nos Times do Mundial enquanto estão nele.
- A simulação não muda; `VERSAO_SIM` não sobe.
