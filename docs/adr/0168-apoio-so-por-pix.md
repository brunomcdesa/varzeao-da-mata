# 0168 — Apoio só por Pix (sem Apoia-se)

- Status: aceito (decidido com o dono em 02/12/2026). O valor do Item subiu para R$ 30 no ADR-0169.
- Data: 2026-12-02
- Substitui: a parte do Apoia-se do ADR-0108. Revê: ADR-0167.

## Contexto

O ADR-0108 previa o apoio mensal pelo Apoia-se (R$ 5 e R$ 15), e o ADR-0167 juntou a ele o Pix avulso. O dono decidiu não seguir com o Apoia-se. A página nunca chegou a abrir.

## Decisão

- **Sem apoio mensal.** Todo apoio é um Pix pela página Apoie (ADR-0167). Não existe Pix mensal nem outra plataforma de assinatura.
- **Termo:** o Pix aprovado se chama **Apoio**, e quem fez um é **Apoiador**. O termo "Apoio avulso" sai do GLOSSARY.
- **Selo de Apoiador:** é sempre o histórico ("Apoiou na T3", com as Temporadas). O "Apoiador" ativo deixa de existir.
- **Item de Apoiador (Faixa da Mata):** é de quem somar R$ 15 em Apoios aprovados **numa mesma Temporada**. Apoios de Temporadas diferentes não somam. Quem ganha fica com o Item para sempre. Continua fora da Loja e sai na Rodada 4 da T3 (ADR-0101).
- **Workflow `apoiador`:** passa a registrar, já aprovado, um Pix que o dono achou no extrato sem aviso no site. Ele recebe o @ e o valor, e tem simulação antes de gravar. O workflow não abre nem encerra mais nada.
- **Histórico:** a tabela `apoio` (do Apoia-se) continua sendo lida, só como histórico. Períodos com R$ 15 antigos ainda dão o Item. Na Troca de Conta, o período que ainda estiver aberto é fechado.

## Consequências

- A regra de ouro do ADR-0108 continua igual.
- Sem assinatura, não há nada a cobrar nem a cancelar todo mês. A renda depende de lembrar a galera da página Apoie (Reels, bio e créditos).
- O Item passa a depender de somar Pix na Temporada. Por isso a página Apoie diz isso com todas as letras.
