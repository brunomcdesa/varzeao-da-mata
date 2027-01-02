# 0242 — Formações da T5: vagas flexíveis e mais seis

- Status: aceito (vaga automática pelo Elenco, correções com as 6 novas e início na T5 escolhidos pelo
  Bruno em 01/01/2027; lista de trocas ampliada com a revisão do Jonatas no mesmo dia)
- Data: 2027-01-01

## Contexto

As vagas de cada Formação eram fixas (ADR-0212). Um Time com muitos volantes e poucos meias punha
volante fora de posição no 4-3-3, embora o futebol de verdade jogue assim. A revisão trouxe as trocas
que cada Formação deveria aceitar e mais desenhos.

## Decisão

- **Vaga flexível** (`VAGAS_FLEXIVEIS_T5`): a Formação mantém o padrão. Só quando falta gente na Posição
  entra a alternativa, na própria Posição e com o OVR cheio. Depois dela vale o fora de posição de sempre.

  | Formação | Padrão do meio e das pontas | Aceita, se faltar gente |
  |---|---|---|
  | 4-4-2 | 2 VOL, 2 PON | MEI nos volantes; MEI aberto nos pontas |
  | 4-3-3 | 1 VOL, 2 MEI, 2 PON | qualquer combinação de VOL e MEI |
  | 3-5-2 | 2 LAT de ala, 1 VOL, 2 MEI | PON ou MEI nas alas; qualquer combinação de VOL e MEI no meio |
  | 4-2-3-1 | 2 VOL, 1 MEI, 2 PON | MEI nos volantes; MEI aberto nos pontas |
  | 5-3-2 | 2 VOL, 1 MEI | qualquer combinação de VOL e MEI |
  | 4-1-2-1-2 | 1 VOL, 3 MEI | VOL nos 2 meias do meio do losango |
  | 3-4-3 | 2 LAT de ala, 2 MEI, 2 PON | PON ou MEI nas alas; VOL nos meias |
  | 5-4-1 | 2 MEI, 2 PON | VOL em 1 dos meias; MEI aberto nos pontas |
  | 4-2-4 | 1 VOL, 1 MEI, 2 PON | 2 VOL ou 2 MEI |
  | 4-3-2-1 | 1 VOL, 4 MEI | qualquer combinação de VOL e MEI nos 3 recuados |
  | 4-2-1-3 | 2 VOL, 1 MEI, 2 PON | MEI nos volantes |
  | 3-4-2-1 | 2 LAT de ala, 2 VOL, 2 MEI | PON ou MEI nas alas; MEI nos volantes |
  | 4-4-1-1 | 3 MEI, 2 PON | VOL nos 2 meias recuados; MEI ou LAT abertos nos pontas |
  | 4-2-2-2 | 2 VOL, 2 MEI | MEI nos volantes |
  | 4-1-4-1 | 1 VOL, 2 MEI, 2 PON | MEI no volante |

- **O 4-3-3 (2) sai**, pela revisão: o 4-3-3 flexível já dá os três meias. São 15 Formações. Quem tinha
  o 4-3-3 (2) guardado joga no 4-3-3 (`formacaoNaTemporada`); ele só continua no código para desenhar
  os jogos de antes e o Reels da estreia. A Jogada dele, a Chegada, fica com o 4-2-2-2.
- Perder 3 de OVR fora da Posição principal (ideia da revisão) fica de fora: na vaga flexível o
  Jogador está na própria Posição, e fora de posição o OVR já sai pelos pesos da vaga.

- O 3-4-3 e o 5-4-1 passam a ter 2 meias no meio.
- Seis Formações novas. Cada uma usa uma Jogada que já existe:

  | Formação | ZAG | LAT | VOL | MEI | PON | ATA | Jogada |
  |---|---|---|---|---|---|---|---|
  | 4-3-2-1 | 2 | 2 | 1 | 4 | 0 | 1 | Tabela |
  | 4-2-1-3 | 2 | 2 | 2 | 1 | 2 | 1 | Um contra um |
  | 3-4-2-1 | 3 | 2 | 2 | 2 | 0 | 1 | Jogo de ala |
  | 4-4-1-1 | 2 | 2 | 0 | 3 | 2 | 1 | Enfiada |
  | 4-2-2-2 | 2 | 2 | 2 | 2 | 0 | 2 | Chegada |
  | 4-1-4-1 | 2 | 2 | 1 | 2 | 2 | 1 | Contragolpe |

- Duas Formações agora podem ter as mesmas vagas (4-2-1-3 e 4-2-3-1, 4-1-4-1 e 4-3-3,
  4-4-1-1 e 4-3-3 (2), 5-4-1 e 3-4-3), então a Escalação guarda a
  `formacao`, e o desenho sai dela (`lugaresDoOnzeT4`). Jogos antigos seguem pelas Posições, e o 3-4-3
  e o 5-4-1 já jogados mantêm o desenho com volante.
- Nota: as novas entram nas tabelas do ADR-0212 e do ADR-0214. Cada variação tem a sua Nota esperada
  (`expectativaDasVariacoes.ts`, gerado por `scripts/calibrar-variacoes-t5.ts`).
- `VERSAO_SIM_T5` 55 e `VERSAO_SIM_T6` 57. A T4 não muda.

## Consequências

- Entre Times iguais (2.500 Partidas cada), as Formações vencem de 32% (3-4-3) a 40% (4-1-4-1). As sem
  volante ficam na parte de baixo.
- O Limite por Posição continua 30 por Time: o 4-3-2-1 usa 4 dos 6 meias.
- O Técnico não escolhe a variação, e o limite de fixados por Posição segue o padrão da Formação.
- Nas trocas durante o jogo, o reserva entra na Posição de quem saiu, como antes.
- O Reels das 10 Formações da estreia fica como foi publicado.
