# 0231 — Estádio de cada Time, Presidente e Caixa do Clube

- Status: regras aceitas pelo Bruno em 2026-12-28; visual e nomes da T5 aprovados pelo Bruno em 2026-12-28; o Reels de anúncio aguarda aprovação da prévia; valores da T6 aguardam simulação
- Data: 2026-12-28

## Contexto

Estádio próprio foi a ideia mais curtida do mural, de @aranha_futebol_clube. O Bruno quer um padrão inicial com a personalidade de cada Time e que o Elenco personalize depois, sem dar mais trabalho ao Técnico.

## Decisão

**T5, desde a Rodada 1: a base**

- Cada Time tem um Estádio com nome, placas, madeira nas suas cores e uma Marca do Estádio, que só existe ali. Aparece no Reels, no Ao Vivo, na Visão 3D e na página do Time.
- É só visual, para sempre: não muda OVR, Duelo nem mando. Não sobe `VERSAO_SIM`.
- Vale só nos pontos corridos. Copa, Mundial, Supercopa e Amistosos são no Campo do Varzeão, neutro.
- Um Reels próprio apresenta os Estádios antes da Rodada 1, com crédito a quem deu a ideia.
- Se o prazo apertar, estreia com nome, placas e cores, e as Marcas entram depois.

**T6, desde a Rodada 1: a personalização**

- **Presidente**: Jogador do Elenco, eleito no site pelos Jogadores com Vínculo, um voto cada, na Pré-temporada. Mandato de uma Temporada, com reeleição. Não pode ser o Capitão, e o Técnico não joga. Empate: quem tem mais Partidas pelo Time.
- Se sair, ou sumir (3 Rodadas sem Presença nem ação no site), assume o segundo mais votado; sem ele, a vaga espera e a Caixa acumula. O dono pode remover o Presidente.
- Ele escolhe as Obras, o nome do Estádio (de uma lista pronta, uma vez por Temporada), a meta de doação e o Uniforme, que sai do Técnico. Sem Presidente, o Uniforme volta ao Técnico.
- **Caixa do Clube**: começa zerada; recebe um fixo por Rodada, um extra pelo resultado e doações de Moedas, com teto por Jogador e por Time. Extrato público, doação sem devolução.
- **Obras**: comuns e exclusivas do Time, uma por vez, prontas na Rodada seguinte e para sempre.
- **Conquistas**: peças raras. Títulos antigos contam; os outros marcos começam do zero na T6.
- Preços, receitas e tetos saem de simulação e passam pelo Bruno.

**O desenho**

- 2D em `renderer/src/estadios.ts`: a Marca numa faixa atrás dos gols, na grade de sempre.
- 3D em `visao3d/marcaDoEstadio.ts`: a Marca num palanque atrás da torcida, no meio, onde a câmera olha. É esculpida por `visao3d/escultura.ts`: volumes que se fundem, relevo, pintura por ponto, sombra nas dobras e contorno. O risco do pelo, da pena, da casca e da pedra, o brilho e a luz na beirada são pintados por pixel. Duas versões foram recusadas: a de formas simples encostadas e a lisa, em que o lobo parecia um burro.
- A cena com a Marca fica entre 210 e 247 mil triângulos (168 mil no campo neutro), dentro do limite do ADR-0223.

## Consequências

- Montar a Marca de uma vez leva de 0,3 a 0,7 s. No site ela é montada em fatias entre um quadro e outro e aparece 2 a 6 s depois de abrir a Visão 3D. Medido com a CPU 4 vezes mais lenta: 95% das fatias até 8 ms, a maior com 72 ms. Falta conferir num celular de verdade.
- Time guardado que entrar na Liga precisa de nome, Marca 2D e Marca 3D; um teste cobra.
- `estadioDaPartida` (shared) decide quem tem Estádio; o worker manda no vídeo e no arquivo da Partida. O Narrador diz o lugar na abertura ("na Pedra da Onça").
- A página do Time mostra a Marca e o nome desde que a T5 está no ar; a da Partida, só nos jogos da Liga.
- O Reels (`anuncioDosEstadios.ts`, id `estadios-dos-times`) só entra em `REELS_PROGRAMADOS` depois de aprovado. O dia da Rodada 1 vem do calendário no banco. As fotos das Marcas (`renderer/video/estadios/`) saem de `scripts/previa-estadios.ts`: mudou a Marca, refaça a foto.
