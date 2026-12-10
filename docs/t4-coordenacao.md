# T4 (onze em campo): quem faz o quê

Nota para alinhar as sessões que trabalham no `t4-onze` (ADR-0148 e ADR-0160). A mesma nota está
no Projeto (claude/t4-onze-coordenacao.md). Anote aqui o que for pegar antes de mexer.

- **Parte visual da T4** (sessão …SzGE85yz2Sf), num branch próprio `t4-visual` que sai do
  `t4-onze`: renderer de 11 em campo (lugares das 6 Formações, câmera que segue a bola), animação
  e narração das rotas Lado e Lançamento, e a prévia em vídeo. Arquivos: `packages/renderer/src/*`
  e os scripts de prévia.
- **Worker, simulação e site/App** (sessão …NyzYMrshRTCAF1akdYsYRZ): Inscrição nas Posições
  novas, virada das Habilidades, Elenco e painel com 7 Posições e Limite de 30.
- Mudança em `shared/src/onze.ts` ou em `sim/src/tiposT4.ts` é anotada aqui antes, porque os dois
  lados dependem deles.

- **09/12/2026 (sessão …NyzYMrshRTCAF1akdYsYRZ):** `shared/src/onze.ts`: a 4-4-2 passou a ter
  2 meias e 2 pontas (sem volantes), como o 4-4-2 em linha do futebol real. Quem usa
  `VAGAS_DA_FORMACAO_T4` ou a Formação padrão já vê a mudança. Ver ADR-0148.

- **09/12/2026 (sessão do Paulo, a pedido do Bruno):** `shared/src/onze.ts` ganhou
  `habilidadesComOvrT4` (OVR à mão com as 8 Habilidades) no branch `t4-worker-onze`, e
  `DESCRICAO_DA_FORMACAO_T4` no branch `t4-seletor-formacao` (seletor de Formação do Capitão no
  site, ADR-0162, aguardando a aprovação da prévia). Sprites de LAT, VOL e PON ficam com a sessão
  do `t4-visual`; não mexi em `packages/renderer`.
