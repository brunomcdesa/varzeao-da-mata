# Treino jogável: mini-jogo de timing que dá Habilidade sem precisar jogar

A partir da Pré-temporada da T4, o Treino deixa de ser a Habilidade de foco (ADR-0023) e passa a ser um mini-jogo no site/App. Quem treina ganha Habilidade de verdade, mesmo sem ser escalado.

Motivo: o Treino de foco só acelerava ganhos de quem já jogava. Com 11 em campo e Elencos de até 30 (ADR-0148), muita gente passa Rodadas sem entrar. O Treino dá a essas pessoas uma forma diária de evoluir o próprio Jogador.

## Regras

- **Formato:** QTE de timing. Uma barra corre, e o Jogador toca quando o marcador passa na zona verde. São de 5 a 8 toques, cerca de 20 s por sessão. O mesmo motor serve para todos os treinos. Muda só a cena: o boneco do próprio Jogador, com uniforme e Itens, fazendo o fundamento.
- **Qual Habilidade:** qualquer uma das Habilidades, escolhida a cada sessão, inclusive as que não pesam no OVR da Posição (contam quando o Jogador joga fora de posição).
- **Dificuldade:** sobe com a Habilidade treinada. Quanto mais alta, menor a zona verde e mais rápida a barra.
- **Nota e ganho:** cada toque vale Perfeito (2), Bom (1) ou Erro (0). Sobre o máximo da sessão: Ouro só com todos Perfeitos (100%), Prata a partir de 60%, Bronze a partir de 35%, e abaixo disso Completou. Completou dá 40% do ganho; Bronze, Prata e Ouro dão 60%, 80% e 100%. O ganho cheio é 1 ponto, com a mesma curva da Partida: quem já está alto sobe mais devagar (`fatorDeGanho`). O Treino nunca tira Habilidade.
- **Frequência:** uma sessão valendo por dia. O dia vira à meia-noite de Brasília. Depois da sessão que vale, o Jogador pode praticar à vontade, sem ganho. Como há uma Rodada por dia, o teto é de cerca de 1 ponto por Rodada vindo do Treino, separado do limite por Partida (2 pontos, 4 no Clássico).
- **Quem treina:** todo Jogador com Vínculo, inclusive reserva, suspenso e quem está fora da Escalação. Técnico não treina, porque não tem Habilidades.
- **Trapaça:** o servidor sorteia a sessão (semente própria, que define ritmo e zonas) e só aceita resultados com tempos plausíveis. A nota é recalculada no servidor a partir dos toques. O teto pequeno limita o estrago de quem burlar.
- **Recompensa:** o Treino não dá Moedas. Dá a Conquista "Treino de ouro" (7 dias seguidos com Ouro), só como selo: ela nunca paga Moedas, mesmo sendo de nível Difícil.
- **Onde aparece:** no painel do dono (dobra "Treino", no lugar do foco), com a tela cheia do mini-jogo. Na Carreira, a sequência de dias e os 5 últimos Treinos que valeram (Habilidade, Nota e ganho). No App, o Aviso "Hora do Treino" às 19h para quem ainda não treinou no dia, ligado na página de Avisos (só com Vínculo), desligado por padrão. O Narrador não fala do Treino.
- **Transição:** o foco de Treino de hoje some na abertura da T4, sem compensação. O ganho que ele já deu fica.

## Considered Options

- **Mini-jogo de mira/arraste:** rejeitada. Cada Habilidade precisaria de uma mecânica própria.
- **Quiz de lance:** rejeitada. Não tem cara de treino.
- **Manter o foco e somar o mini-jogo:** rejeitada. Seriam dois termos e dois bônus somando.
- **Ouro a partir de 80% dos pontos:** trocada por Ouro só com todos Perfeitos, a pedido do dono, para ser difícil.
- **Treino só como bônus para o próximo jogo:** rejeitada. Não resolve quem não é escalado.
- **Ganho sem teto:** rejeitada. Viraria "quem treina mais ganha" e estouraria o OVR, o mesmo motivo que derrubou o "+1 fixo por Partida" na ADR-0023.
- **Só as Habilidades da Posição:** trocada por qualquer Habilidade, a pedido do dono.
- **Confiar no resultado do celular:** rejeitada. Validar no servidor é barato.
- **Rodar o mini-jogo no servidor:** rejeitada. A latência atrapalha o timing.
- **Treino dá Moedas:** rejeitada. As Moedas continuam vindo de Salário e feitos (ADR-0087).

## Consequences

- O Treino mexe só nas Habilidades fora da Partida. Não muda a simulação, então a `VERSAO_SIM` não sobe. Partidas já jogadas não mudam.
- Substitui a regra de Treino da ADR-0023. O multiplicador de foco em `evolucao.ts` deixa de ser usado a partir da T4.
- Novo registro por sessão no banco (`treino_sessao`: Jogador, dia, Habilidade, semente, tempos, toques, nota, ganho), com uma única sessão valendo por Jogador e dia; `aviso_aparelho.aviso_treino` guarda o Aviso (migração 047).
- A borda ganha a rota `/treino` (começar e concluir) pelo Vínculo. Quem treina com a Habilidade nova da T4 ainda não gravada é convertido pela virada da ADR-0148 antes do ganho.
- Entra no branch `t4-treino` e ganha um Reels próprio na série de novidades da T4.
