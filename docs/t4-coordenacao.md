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
