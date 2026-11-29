# ADR-0123: Meu Time, a página de quem decide

**Status:** aceito (29/11/2026)

## Contexto

No App, o menu Mais leva a "Meu Jogador", o Card de quem tem Vínculo. Para o Técnico, que não joga,
a página servia pouco. Para trazer alguém, ele precisava abrir Time por Time e adivinhar quem
podia receber Convite ou aceitar Troca casada: as duas só chegam para quem tem Vínculo e ainda
não usou a troca. O Técnico da Onça tentou trazer o Mu_27, da Capivara, e não conseguiu propor a
Troca casada (o formulário nem existia para ele; corrigido à parte).

## Decisão

- **Meu Time** (`#/meu-time`): a página de quem decide pelo Time, o Técnico ou o Capitão sem
  Técnico. No menu Mais do App, o Técnico vê "Meu Time" no lugar de "Meu Jogador"; o Capitão
  que decide vê os dois.
- **Jogadores disponíveis:** de outros Times da Temporada, com Vínculo e sem a troca que vale agora
  já usada (a da Janela, na Janela; a da Temporada, depois), ordenados por OVR, com filtro de
  Posição. Na linha:
  - Posição com vaga no Time: **Convidar** (até 3 Convites abertos);
  - Posição cheia: **Troca casada**, escolhendo quem do Time vai em troca, só entre os que têm
    Vínculo (os dois precisam aceitar pelo site);
  - durante a Copa e antes do fim da Supercopa, só a lista, com o aviso.
- **Contratações** na mesma página: vagas, Pedidos, Convites, Trocas casadas e Fila.
- **Vínculo à vista:** na página de outro Time, o Convidar marca "tem Vínculo", "já usou a troca" ou
  "sem Vínculo", com quem tem Vínculo primeiro; a Troca casada só oferece os pares que podem
  acontecer.
- O painel do Vínculo (borda → worker) ganha, só para quem decide, `disponiveis` e
  `vinculadosDeFora`. Quem decide passa a saber quem tem Vínculo nos outros Times; o Plano e a
  Marcação continuam segredo do Time.

## Considered Options

- **Lista com todos os Jogadores dos outros Times, marcando quem tem Vínculo:** rejeitada pelo dono.
  A lista seria grande e a maior parte das linhas não teria ação.
- **Só a lista, com as ações na página do Time:** rejeitada; obriga a ir e voltar.
- **Seção de disponíveis na página do Técnico, mantendo "Meu Jogador":** rejeitada. O Técnico não
  joga, e "Meu Jogador" não diz o que a página faz.
