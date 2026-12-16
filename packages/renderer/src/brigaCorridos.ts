/**
 * O que a tela e o Narrador dizem da Briga nos pontos corridos (ADR-0187): título, acesso (Série B)
 * e queda (Série A). Cada função aqui é a versão de uma de `desenho.ts`, `video.ts` ou `narracao.ts`,
 * que passam a vez quando a Briga traz `corridos`. O Narrador só fala o que está na tela.
 */
import {
  FALA_DO_TIME, POR_EXTENSO, campeaoNosCorridos, concordar, deQuemDepende, ehUltimaRodada, focoDoTime, necessidadeNosCorridos, nomeDaRodadaDaBriga, oQueValeNosCorridos,
  type BrigaDosCorridos, type BrigaPeloMataMata, type Necessidade, type SituacaoNaBriga, type TimeId,
} from '@liga/shared';

type Lado = 'mandante' | 'visitante';
type Times = Record<Lado, TimeId>;
type Placar = Record<Lado, number>;
const LADOS = ['mandante', 'visitante'] as const;
const curto = (t: TimeId) => FALA_DO_TIME[t].curto;
const quem = (t: TimeId) => `${FALA_DO_TIME[t].artigo} ${curto(t)}`;
const Quem = (t: TimeId) => `${FALA_DO_TIME[t].artigo.toUpperCase()} ${curto(t)}`;
const daSerie = (b: BrigaPeloMataMata) => (b.serie ? ` da Série ${b.serie}` : '');
const hora = (b: BrigaPeloMataMata) => (b.depois.length === 1 ? `das ${b.depois[0]!.hora}h` : null);

export const VALE: Record<BrigaDosCorridos, string> = { TITULO: 'Vale o título', ACESSO: 'Vale o acesso', QUEDA: 'Vale a permanência' };

const PRECISA: Record<BrigaDosCorridos, { empate: string; vitoria: string; resto: string }> = {
  TITULO: { empate: 'Empate dá o título', vitoria: 'Vencendo, é campeão', resto: 'Depende dos outros' },
  ACESSO: { empate: 'Empatando, sobe', vitoria: 'Vencendo, sobe', resto: 'Depende dos outros' },
  QUEDA: { empate: 'Empate salva', vitoria: 'Vencendo, se salva', resto: 'Risco de cair' },
};
const tipoDaNecessidade = (n: Necessidade): 'empate' | 'vitoria' | 'torce' | 'resto' => (n.empate === 'GARANTIDO' ? 'empate' : n.vitoria === 'GARANTIDO' ? 'vitoria' : n.empate === 'ELIMINADO' ? 'torce' : 'resto');

const JA: Record<BrigaDosCorridos, Record<'GARANTIDO' | 'ELIMINADO', string>> = {
  TITULO: { GARANTIDO: 'Já é campeão', ELIMINADO: 'Sem título' },
  ACESSO: { GARANTIDO: 'Já subiu', ELIMINADO: 'Fora do acesso' },
  QUEDA: { GARANTIDO: 'Já salvo', ELIMINADO: 'Já rebaixado' },
};
const ASSIM: Record<BrigaDosCorridos, Record<SituacaoNaBriga, string>> = {
  TITULO: { GARANTIDO: 'Assim: campeão', ELIMINADO: 'Assim: sem título', DEPENDE: 'Assim: depende' },
  ACESSO: { GARANTIDO: 'Assim: sobe', ELIMINADO: 'Assim: não sobe', DEPENDE: 'Assim: depende' },
  QUEDA: { GARANTIDO: 'Assim: salvo', ELIMINADO: 'Assim: cai', DEPENDE: 'Assim: ameaçado' },
};
const NO_FIM: Record<BrigaDosCorridos, Record<'GARANTIDO' | 'ELIMINADO', string>> = {
  TITULO: { GARANTIDO: 'Campeão!', ELIMINADO: 'Sem título' },
  ACESSO: { GARANTIDO: 'Subiu!', ELIMINADO: 'Não sobe' },
  QUEDA: { GARANTIDO: 'Salvo', ELIMINADO: 'Rebaixado' },
};

/** As plaquinhas embaixo do placar (`plaquinhasDaBriga`). */
export function plaquinhasNosCorridos(b: BrigaPeloMataMata, times: Times, placar: Placar, encerrada: boolean, comeco: boolean): Record<Lado, { texto: string; tipo: SituacaoNaBriga }> {
  const uma = (lado: Lado) => {
    const f = focoDoTime(b, times, lado, comeco ? null : placar);
    if (f.antes !== 'DEPENDE') return { texto: JA[f.briga][f.antes], tipo: f.antes };
    if (comeco) {
      const n = tipoDaNecessidade(necessidadeNosCorridos(b, times, lado, f.briga));
      return { texto: n === 'torce' ? 'Vence e torce' : PRECISA[f.briga][n], tipo: 'DEPENDE' as const };
    }
    if (!encerrada) return { texto: ASSIM[f.briga][f.agora], tipo: f.agora };
    if (f.agora !== 'DEPENDE') return { texto: NO_FIM[f.briga][f.agora], tipo: f.agora };
    const h = hora(b);
    return { texto: !ehUltimaRodada(b) ? 'Segue na briga' : h ? `Depende ${h}` : 'Depende dos outros', tipo: f.agora };
  };
  return { mandante: uma('mandante'), visitante: uma('visitante') };
}

/** A viga no topo: "Última Rodada da Série A · Vale o título", "Rodada 17 de 18 da Série A · Campeão: Onça". */
export function faixaNosCorridos(b: BrigaPeloMataMata, times: Times): string {
  const vale = oQueValeNosCorridos(b, times);
  const campeao = campeaoNosCorridos(b, times, null);
  const fim = vale === 'QUEDA' ? `Caem os ${POR_EXTENSO[b.caem!] ?? b.caem} últimos` : vale === 'ACESSO' ? `Sobem os ${POR_EXTENSO[b.corridos!.sobem] ?? b.corridos!.sobem} primeiros` : vale ? (ehUltimaRodada(b) ? VALE.TITULO : 'Briga pelo título') : campeao ? `Campeão: ${curto(campeao)}` : null;
  return `${nomeDaRodadaDaBriga(b)}${daSerie(b)}${fim ? ` · ${fim}` : ''}`;
}

/** Este jogo pode dar o título a um dos dois Times, mesmo antes da última Rodada? */
export const podeDarOTitulo = (b: BrigaPeloMataMata, times: Times): boolean =>
  campeaoNosCorridos(b, times, null) === null && LADOS.some((l) => necessidadeNosCorridos(b, times, l, 'TITULO').vitoria === 'GARANTIDO');

/** O selo da capa do Reels, ou null quando o jogo não decide nada. */
export function seloNosCorridos(b: BrigaPeloMataMata, times: Times): string | null {
  if (podeDarOTitulo(b, times)) return ehUltimaRodada(b) ? VALE.TITULO : 'Pode dar título';
  const vale = oQueValeNosCorridos(b, times);
  if (!ehUltimaRodada(b)) return vale ? 'Reta final' : null;
  const campeao = campeaoNosCorridos(b, times, null);
  if (campeao && (campeao === times.mandante || campeao === times.visitante)) return 'Dia da taça';
  return vale ? VALE[vale] : null;
}

/** A linha de baixo da abertura do Reels: o campeão já certo que não joga esta Partida. */
export function jaDecididoNosCorridos(b: BrigaPeloMataMata, times: Times): string | null {
  const c = campeaoNosCorridos(b, times, null);
  return c && c !== times.mandante && c !== times.visitante ? `Já é campeão: ${curto(c)}` : null;
}

/** Fim do Reels: "Onça campeã" vira o título da tela; aqui, o que aconteceu com quem não é o campeão. */
export function desfechoNaTelaNosCorridos(b: BrigaPeloMataMata, times: Times, gols: Placar): string[] {
  const h = hora(b);
  const dep = !ehUltimaRodada(b) ? 'segue na briga' : h ? `depende ${h}` : 'depende dos outros jogos';
  return LADOS.flatMap((l) => {
    const t = times[l];
    const f = focoDoTime(b, times, l, gols);
    if (f.antes !== 'DEPENDE') return [];
    if (f.agora === 'DEPENDE') return [f.briga === 'QUEDA' ? `${curto(t)} ${concordar([t], 'ameaçad')}` : `${curto(t)} ${dep}`];
    if (f.briga === 'TITULO') return f.agora === 'GARANTIDO' ? [] : [`${curto(t)} sem título`];
    if (f.briga === 'ACESSO') return [f.agora === 'GARANTIDO' ? `${curto(t)} na Série A!` : `${curto(t)} não sobe`];
    return [`${curto(t)} ${concordar([t], f.agora === 'GARANTIDO' ? 'salv' : 'rebaixad')}`];
  });
}

/**
 * O campeão que a tela do fim festeja: quem ficou com o título neste jogo ("Campeão!" na última
 * Rodada, "Já é campeão!" antes dela) ou, na última Rodada, quem já era campeão e recebe a taça.
 */
export function festaNosCorridos(b: BrigaPeloMataMata, times: Times, gols: Placar): { time: TimeId; titulo: string } | null {
  const c = campeaoNosCorridos(b, times, gols);
  if (!c) return null;
  const ultima = ehUltimaRodada(b);
  const joga = c === times.mandante || c === times.visitante;
  const agora = campeaoNosCorridos(b, times, null) === null;
  if (agora) return { time: c, titulo: ultima ? 'Campeão!' : 'Já é campeão!' };
  return ultima && joga ? { time: c, titulo: `A taça é d${quem(c)}!` } : null;
}

// ---------------------------------------------------------------- Narrador

export function aberturaNosCorridos(b: BrigaPeloMataMata, times?: Times): string {
  const vale = times ? oQueValeNosCorridos(b, times) : null;
  const campeao = times ? campeaoNosCorridos(b, times, null) : null;
  const joga = !!times && (campeao === times.mandante || campeao === times.visitante);
  if (!ehUltimaRodada(b)) {
    const rodada = `Rodada ${b.rodada} de ${b.ultimaRodada}${daSerie(b)}`;
    if (times && podeDarOTitulo(b, times)) return `${rodada}, e hoje pode sair o campeão!`;
    return vale === 'TITULO' ? `${rodada}, e a briga pelo título esquenta!` : vale === 'ACESSO' ? `${rodada}, e a briga pra subir esquenta!` : vale === 'QUEDA' ? `${rodada}, e a briga pra não cair esquenta!` : `${rodada}!`;
  }
  if (campeao && joga) return `Última Rodada${daSerie(b)}, dia de entregar a taça pr${quem(campeao)}!`;
  return vale === 'TITULO' ? `Última Rodada, valendo o título${daSerie(b)}!` : vale === 'ACESSO' ? 'Última Rodada, valendo vaga na Série A!' : vale === 'QUEDA' ? 'Última Rodada, valendo a permanência na Série A!' : `Última Rodada${daSerie(b)}!`;
}

/** Quem já entra em campo decidido (a plaquinha do começo mostra o mesmo). */
export function falaDosDecididos(b: BrigaPeloMataMata, times: Times): string {
  return LADOS.flatMap((l) => {
    const t = times[l];
    const f = focoDoTime(b, times, l, null);
    if (f.antes === 'DEPENDE') return [];
    if (f.briga === 'TITULO') return f.antes === 'GARANTIDO' ? [`${Quem(t)} já é campeão${daSerie(b)}!`] : [];
    if (f.briga === 'ACESSO') return [f.antes === 'GARANTIDO' ? `${Quem(t)} já subiu pra Série A!` : `${Quem(t)} já está fora do acesso, joga pela honra.`];
    return f.antes === 'ELIMINADO' ? [`${Quem(t)} já está ${concordar([t], 'rebaixad')}, joga pela honra.`] : [`${Quem(t)} já está ${concordar([t], 'salv')} da queda.`];
  }).join(' ');
}

export function falasDaNecessidadeNosCorridos(b: BrigaPeloMataMata, times: Times): string[] {
  return LADOS.flatMap((l) => {
    const t = times[l];
    const f = focoDoTime(b, times, l, null);
    if (f.antes !== 'DEPENDE') return [];
    const n = tipoDaNecessidade(necessidadeNosCorridos(b, times, l, f.briga));
    if (f.briga === 'TITULO') {
      return [n === 'empate' ? `Um empate já dá o título pr${quem(t)}!` : n === 'vitoria' ? `${Quem(t)} depende só de si: vencendo, é campeão!` : n === 'torce' ? `${Quem(t)} precisa vencer e torcer pelos outros resultados pra ser campeão!` : `${Quem(t)} sonha com o título, mas depende dos outros resultados.`];
    }
    if (f.briga === 'ACESSO') {
      return [n === 'empate' ? `Um empate já põe ${quem(t)} na Série A!` : n === 'vitoria' ? `${Quem(t)} depende só de si: vencendo, sobe pra Série A!` : n === 'torce' ? `${Quem(t)} precisa vencer e torcer pelos outros resultados pra subir!` : `${Quem(t)} sonha com o acesso, mas depende dos outros resultados.`];
    }
    return [n === 'empate' ? `Um empate já salva ${quem(t)}!` : n === 'vitoria' ? `${Quem(t)} depende só de si: vencendo, fica na Série A!` : n === 'torce' ? `${Quem(t)} precisa vencer e ainda torcer pelos outros resultados pra não cair!` : `${Quem(t)} corre risco de cair e depende dos outros resultados.`];
  });
}

const PESO: Record<SituacaoNaBriga, number> = { GARANTIDO: 0, DEPENDE: 1, ELIMINADO: 2 };
/** Quem estava em aberto, do mais feliz ao mais triste com este placar. */
const emAberto = (b: BrigaPeloMataMata, times: Times, placar: Placar) =>
  LADOS.map((l) => ({ t: times[l], f: focoDoTime(b, times, l, placar) })).filter((x) => x.f.antes === 'DEPENDE').sort((x, y) => PESO[x.f.agora] - PESO[y.f.agora]);

export function seAcabarAssimNosCorridos(b: BrigaPeloMataMata, times: Times, placar: Placar, antes?: Placar): string {
  const era = new Map(antes ? emAberto(b, times, antes).map((x) => [x.t, `${x.f.briga}${x.f.agora}`]) : []);
  const ultima = ehUltimaRodada(b);
  const partes = emAberto(b, times, placar).filter((x) => !antes || era.get(x.t) !== `${x.f.briga}${x.f.agora}`).map(({ t, f }) => {
    const q = quem(t);
    if (f.briga === 'TITULO') return f.agora === 'GARANTIDO' ? `${q} é campeão` : f.agora === 'ELIMINADO' ? `${q} fica sem o título` : ultima ? `${q} ainda depende ${deQuemDepende(b)} pra ser campeão` : `${q} segue na briga pelo título`;
    if (f.briga === 'ACESSO') return f.agora === 'GARANTIDO' ? `${q} sobe pra Série A` : f.agora === 'ELIMINADO' ? `${q} não sobe` : ultima ? `${q} ainda depende ${deQuemDepende(b)} pra subir` : `${q} segue na briga pra subir`;
    return f.agora === 'GARANTIDO' ? `${q} se salva` : f.agora === 'ELIMINADO' ? `${q} cai pra Série B` : `${q} ainda corre risco de cair`;
  });
  return partes.length ? `Se terminar assim, ${partes.join(', e ')}!` : '';
}

export function desfechoNosCorridos(b: BrigaPeloMataMata, times: Times, placar: Placar): string[] {
  const ultima = ehUltimaRodada(b);
  const festa = festaNosCorridos(b, times, placar);
  const falas = emAberto(b, times, placar).map(({ t, f }) => {
    const q = Quem(t);
    if (f.briga === 'TITULO') {
      if (f.agora === 'GARANTIDO') return ultima ? `${q} é campeão${daSerie(b)} do Varzeão da Mata!` : `${q} já é campeão${daSerie(b)}, com antecedência! A taça vem na última Rodada.`;
      return f.agora === 'ELIMINADO' ? `${q} fica sem o título.` : ultima ? `${q} agora depende ${deQuemDepende(b)} pra ser campeão.` : `${q} segue na briga pelo título.`;
    }
    if (f.briga === 'ACESSO') return f.agora === 'GARANTIDO' ? `${q} está na Série A da próxima Temporada!` : f.agora === 'ELIMINADO' ? `${q} não sobe desta vez.` : ultima ? `${q} agora depende ${deQuemDepende(b)} pra subir.` : `${q} segue na briga pra subir.`;
    if (f.agora === 'GARANTIDO') return ultima ? `${q} se salvou e fica na Série A!` : `${q} garantiu a permanência na Série A com antecedência!`;
    if (f.agora === 'ELIMINADO') return `${q} está ${concordar([t], 'rebaixad')} pra Série B.`;
    return ultima ? `${q} ainda corre risco de cair, depende ${deQuemDepende(b)}.` : `${q} ainda corre risco de cair.`;
  });
  if (!festa) return falas;
  const joga = festa.time === times.mandante || festa.time === times.visitante;
  // O resultado daqui deu o título a quem nem estava em campo.
  if (!joga) return [...falas, `E com esse resultado, ${quem(festa.time)} é campeão${daSerie(b)}!`];
  return campeaoNosCorridos(b, times, null) ? [`E a taça da Série ${b.serie ?? 'A'} é d${quem(festa.time)}!`, ...falas] : falas;
}

/** Frase de contexto do Ao Vivo, sobre o que a viga mostra. */
export function olhoNaTabelaNosCorridos(b: BrigaPeloMataMata, times: Times): string | null {
  const vale = oQueValeNosCorridos(b, times);
  return vale === 'TITULO' ? 'Olho na tabela: é briga pelo título!' : vale === 'ACESSO' ? `Olho na tabela: os ${POR_EXTENSO[b.corridos!.sobem] ?? b.corridos!.sobem} primeiros sobem pra Série A!` : vale === 'QUEDA' ? `Olho na tabela: os ${POR_EXTENSO[b.caem!] ?? b.caem} últimos caem pra Série B!` : null;
}
