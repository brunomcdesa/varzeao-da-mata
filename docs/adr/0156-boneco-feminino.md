# ADR-0156: Boneco feminino

- **Situação:** aceita (07/12/2026). Vale a partir da T4. Até a T3, o Meu Personagem não mostra
  o Boneco nem os penteados novos, o worker recusa e a Escalação nunca guarda Boneco feminino.

## Contexto

Muitas mulheres estão se inscrevendo no Varzeão, mas o boneco tinha uma silhueta só, sem
penteados longos, e o Narrador falava sempre no masculino ("o goleiro", "o atacante da Onça").

## Decisão

- **Boneco:** um campo novo da Aparência no Meu Personagem, **Masculino** ou **Feminino**.
  Grátis, como o resto da Aparência. Sem escolha, masculino (todo Jogador de antes).
- **Silhueta própria:** o feminino tem ombros mais estreitos, cintura fina e quadril um pouco
  mais largo nas poses de frente, de costas, de lado, no chute, na comemoração, no aviãozinho,
  na joelhada e no mortal. O mergulho do goleiro fica igual.
- **Rosto:** cílios logo acima dos olhos e boca. O feminino não usa a Barba da Loja (o Item
  continua dele, só não aparece).
- **Penteados novos, grátis:** Rabo de cavalo, Longo solto e Tranças longas (o coque fica só como
  Corte da Loja, ADR-0154, porque o desenho era quase o mesmo). Valem para
  qualquer Boneco. Um Corte da Loja continua por cima do penteado.
- **Narração flexionada:** "a goleira", "a zagueira", "a meia", "a atacante da Onça", "Bia,
  zagueira do Tatu", "entra a meia, pra jogar de zagueira", com "da/na/pra" no lugar de
  "do/no/pro". As falas que diziam "o goleiro" ou "o zagueiro" sem ser de alguém agora falam
  de quem está no lance ("e a goleira pega!") ou da zaga ("parte pra cima da zaga").
- **Congelado na Escalação:** a Escalação guarda se cada Jogador estava com o Boneco feminino,
  como os Itens. A narração de Partida já jogada nunca muda. O desenho segue a Aparência de
  agora, como a pele e o cabelo já faziam.
- Só visual e narração: a simulação não muda e a `VERSAO_SIM` fica.

## Consequências

- `visual` do Jogador ganha `boneco: 'FEMININO'` (sem o campo, masculino). A migração 046 põe a
  coluna `feminina` na `escalacao`; `DadosDoVideo.femininas` leva ao renderer na mesma ordem dos
  apelidos (titulares e depois o Banco).
- O Técnico à beira do campo e o Juiz continuam com o desenho de sempre.
