/**
 * Força do Time (ADR-0028, ADR-0217): o OVR médio do Elenco ou de uma escalação, e por setor,
 * como no EA FC (Ataque = atacantes, Meio = meias, Defesa = zagueiros e goleiro).
 */
import { OVR_JOGADOR_DA_BASE, posicoesDaFormacao } from './index.js';
import type { Formacao, Posicao } from './index.js';
import { ovrDasHabilidades, type Habilidades } from './habilidades.js';
import { etapaDa } from './rodada.js';
import { COBERTURA_DA_VAGA_T4, FORMACAO_PADRAO_T4, ovrExatoT4, posicoesDaFormacaoT4, type FormacaoT4, type HabilidadesT4, type PosicaoT4 } from './onze.js';

export interface ForcaDoTime {
  ovr: number;
  ataque: number;
  meio: number;
  defesa: number;
}

const VAGAS: Record<Posicao, number> = { GOL: 1, ZAG: 2, LAT: 0, VOL: 0, MEI: 2, PON: 0, ATA: 2 };

/**
 * Força de uma escalação já montada (7 lugares até a T3, 11 na T4; null = Jogador da Base).
 * Com 11 em campo: Ataque = atacantes e pontas, Meio = meias e volantes, Defesa = goleiro,
 * zagueiros e laterais.
 */
export function forcaDaEscalacao(lugares: { posicao: Posicao; ovr: number | null }[]): ForcaDoTime {
  const media = (ps: Posicao[]) => {
    const xs = lugares.filter((l) => ps.includes(l.posicao)).map((l) => l.ovr ?? OVR_JOGADOR_DA_BASE);
    return xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : OVR_JOGADOR_DA_BASE;
  };
  return { ovr: media(['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA']), ataque: media(['ATA', 'PON']), meio: media(['MEI', 'VOL']), defesa: media(['GOL', 'ZAG', 'LAT']) };
}

/**
 * OVR geral do Time (ADR-0217): a média de todo o Elenco, sem olhar rodízio, suspensão nem
 * Formação. Setor sem ninguém vale o Jogador da Base.
 */
export function forcaDoElenco(elenco: readonly { posicao: Posicao; ovr: number }[]): ForcaDoTime {
  return forcaDaEscalacao(elenco.map((j) => ({ posicao: j.posicao, ovr: j.ovr })));
}

/**
 * Escalação provável do próximo jogo, pela regra do rodízio: em cada posição entra quem jogou
 * menos na Temporada (empate: quem se inscreveu antes); vaga sem inscrito é da Base.
 */
export function forcaProvavel(elenco: { posicao: Posicao; ovr: number; jogos: number; inscritoEm: string; cartoes?: { suspenso?: unknown } }[], inscritosAte: string | null = null): ForcaDoTime {
  return forcaDaEscalacao(escalacaoProvavel(elenco, inscritosAte).map((l) => ({ posicao: l.posicao, ovr: l.ovr })));
}

/**
 * Os 7 lugares da escalação provável (GOL, ZAG, ZAG, MEI, MEI, ATA, ATA); null = Base.
 * `inscritosAte` (Mata-mata, ADR-0057): quem se inscreveu depois disso não entra.
 * Suspenso (ADR-0116) também não entra, como na Escalação.
 * `formacao` (ADR-0044): as vagas vêm dela e a vaga sem inscrito da Posição vai para quem
 * sobrou de outra (fora de posição, com o OVR pelos pesos da vaga), como na Escalação.
 */
export function escalacaoProvavel<J extends { id?: string; posicao: Posicao; ovr: number; jogos: number; inscritoEm: string; habilidades?: Habilidades; cartoes?: { suspenso?: unknown } }>(
  elenco: J[],
  inscritosAte: string | null = null,
  formacao: Formacao | null = null,
  /** Titulares fixados (ADR-0111): na frente de todos na Posição, como na Escalação de verdade. */
  fixados: readonly string[] = [],
): { posicao: Posicao; jogador: J | null; ovr: number | null; posicaoDeOrigem?: Posicao }[] {
  const fixado = (j: J) => Number(!!j.id && fixados.includes(j.id));
  const filas = new Map<Posicao, J[]>();
  for (const posicao of Object.keys(VAGAS) as Posicao[]) {
    filas.set(
      posicao,
      elenco
        .filter((j) => j.posicao === posicao && !foraDoMataMata(j, inscritosAte) && !j.cartoes?.suspenso)
        .sort((a, b) => fixado(b) - fixado(a) || a.jogos - b.jogos || a.inscritoEm.localeCompare(b.inscritoEm)),
    );
  }
  // Sem Formação: o 2-2-2 da T1, e vaga sem inscrito é da Base.
  const vagas: Posicao[] = formacao ? posicoesDaFormacao(formacao) : (Object.keys(VAGAS) as Posicao[]).flatMap((p) => Array<Posicao>(VAGAS[p]).fill(p));
  const lugares: { posicao: Posicao; jogador: J | null; ovr: number | null; posicaoDeOrigem?: Posicao }[] = vagas.map((posicao) => {
    const j = filas.get(posicao)!.shift() ?? null;
    return { posicao, jogador: j, ovr: j?.ovr ?? null };
  });
  // Com Formação (ADR-0044): vaga sem inscrito da Posição vai para quem sobrou de outra, fora de posição.
  if (formacao) {
    for (const l of lugares) {
      if (l.jogador) continue;
      for (const origem of QUEM_COBRE[l.posicao]) {
        const j = filas.get(origem)!.shift();
        if (!j) continue;
        l.jogador = j;
        l.posicaoDeOrigem = origem;
        l.ovr = j.habilidades ? ovrDasHabilidades(l.posicao, j.habilidades) : j.ovr;
        break;
      }
    }
  }
  return lugares;
}

/**
 * Escalação provável da T4 (ADR-0148): os 11 lugares da Formação (4-4-2 sem escolha), com o rodízio
 * de sempre (fixados na frente, depois quem jogou menos). Vaga sem inscrito da Posição vai para
 * quem sobrou de outra, pela cobertura da vaga (fora de posição, com o OVR pelos pesos da vaga);
 * sem ninguém, é da Base (null).
 */
export function escalacaoProvavelT4<J extends { id?: string; posicao: Posicao; ovr: number; jogos: number; inscritoEm: string; habilidades?: Habilidades; cartoes?: { suspenso?: unknown } }>(
  elenco: J[],
  inscritosAte: string | null = null,
  formacao: FormacaoT4 | null = null,
  fixados: readonly string[] = [],
): { posicao: Posicao; jogador: J | null; ovr: number | null; posicaoDeOrigem?: Posicao }[] {
  const fixado = (j: J) => Number(!!j.id && fixados.includes(j.id));
  const filas = new Map<PosicaoT4, J[]>();
  for (const j of elenco) {
    if (foraDoMataMata(j, inscritosAte) || j.cartoes?.suspenso) continue;
    filas.set(j.posicao as PosicaoT4, [...(filas.get(j.posicao as PosicaoT4) ?? []), j]);
  }
  for (const fila of filas.values()) fila.sort((a, b) => fixado(b) - fixado(a) || a.jogos - b.jogos || a.inscritoEm.localeCompare(b.inscritoEm));
  const lugares: { posicao: Posicao; jogador: J | null; ovr: number | null; posicaoDeOrigem?: Posicao }[] = posicoesDaFormacaoT4(formacao ?? FORMACAO_PADRAO_T4).map((posicao) => {
    const j = filas.get(posicao)?.shift() ?? null;
    return { posicao, jogador: j, ovr: j?.ovr ?? null };
  });
  for (const l of lugares) {
    if (l.jogador) continue;
    for (const origem of COBERTURA_DA_VAGA_T4[l.posicao as PosicaoT4]) {
      const j = filas.get(origem)?.shift();
      if (!j) continue;
      l.jogador = j;
      l.posicaoDeOrigem = origem;
      const h = j.habilidades as unknown as HabilidadesT4 | undefined;
      l.ovr = h && typeof h.CRU === 'number' ? Math.round(ovrExatoT4(l.posicao as PosicaoT4, h)) : j.ovr;
      break;
    }
  }
  return lugares;
}

/**
 * Formação (ADR-0044): de onde vem quem cobre uma vaga sem inscrito da Posição. Primeiro a
 * Posição vizinha, depois a outra. Goleiro só joga no gol, e ninguém de linha vai para o gol.
 */
export const QUEM_COBRE: Readonly<Record<Posicao, readonly Posicao[]>> = {
  GOL: [],
  ZAG: ['MEI', 'ATA'],
  MEI: ['ZAG', 'ATA'],
  ATA: ['MEI', 'ZAG'],
  // Só existem na T4, que usa COBERTURA_DA_VAGA_T4 (ADR-0148).
  LAT: ['ZAG', 'MEI', 'ATA'],
  VOL: ['MEI', 'ZAG', 'ATA'],
  PON: ['ATA', 'MEI', 'ZAG'],
};

/** Minutos antes do Apito Inicial em que a Escalação sai (o Corte). */
export const CORTE_MINUTOS = 30;

type JogoDoCalendario = { fase: 'LIGA' | 'MATA_MATA'; rodada: number; apito: string; mandante: string; visitante: string; situacao: string; classificado?: string; amistoso?: boolean; copa?: string };

/**
 * Mata-mata (ADR-0057) na escalação provável: se o próximo jogo do Time é do Mata-mata, só entra
 * quem se inscreveu até o Corte do último jogo dele na Fase de Liga. Devolve esse instante (ISO),
 * ou null quando vale o Elenco todo (próximo jogo na Fase de Liga, ou nenhum jogo pela frente).
 * Entre a Semifinal e a criação da Final, quem venceu a Semifinal já conta como no Mata-mata.
 */
export function inscritosAteNoProximoJogo(calendario: readonly JogoDoCalendario[], time: string): string | null {
  return limiteDoProximoJogo(calendario, time)?.ate ?? null;
}

/**
 * O limite de Inscrição do próximo jogo do Time e onde estreia quem chegou depois dele: na Copa
 * (ADR-0088), a Janela que fechou no Corte do primeiro jogo dela, e o novato estreia na Fase de
 * Liga; no Mata-mata (ADR-0057), a estreia é na próxima Temporada. A conta é a da Escalação
 * (worker/escalacao.ts); o Amistoso do dia da Copa segue o mesmo limite.
 *
 * O limite da Copa vale para todos os Times até a Final dela acabar, mesmo quando o próximo jogo
 * marcado do Time já é da Fase de Liga: a etapa seguinte (ou o Amistoso) só é criada depois que a
 * anterior termina, e até lá o novato parecia liberado.
 */
export type EstreiaDoNovato = 'COPA' | 'LIGA' | 'TEMPORADA';
/** "estreia na Fase de Liga" (COPA é de quem ficou fora do Mundial ou da Supercopa). */
export const ESTREIA_NA: Record<EstreiaDoNovato, string> = { COPA: 'estreia na Copa', LIGA: 'estreia na Fase de Liga', TEMPORADA: 'estreia na próxima Temporada' };
/** O que o novato de um Time travado perde (ADR-0241). */
export type ForaDoNovato = 'MUNDIAL' | 'SUPERCOPA' | 'MUNDIAL_E_SUPERCOPA';
/** "não joga o Mundial" */
export const NAO_JOGA: Record<ForaDoNovato, string> = { MUNDIAL: 'não joga o Mundial', SUPERCOPA: 'não joga a Supercopa', MUNDIAL_E_SUPERCOPA: 'não joga o Mundial nem a Supercopa' };
export const foraDoTimeTravado = (trava: { daSupercopa?: readonly string[]; noMundial?: readonly string[] }, time: string): ForaDoNovato =>
  !trava.noMundial?.includes(time) ? 'SUPERCOPA' : trava.daSupercopa?.includes(time) ? 'MUNDIAL_E_SUPERCOPA' : 'MUNDIAL';

/** `trava`: a de liga.json. Time no Mundial ou na Supercopa só joga com o Elenco do fim da Temporada anterior. */
export function limiteDoProximoJogo(
  calendario: readonly JogoDoCalendario[],
  time: string,
  trava?: { times: readonly string[]; daSupercopa?: readonly string[]; noMundial?: readonly string[]; inscritosAte?: string },
): { ate: string; estreia: EstreiaDoNovato; fora?: ForaDoNovato } | null {
  if (trava?.inscritosAte && trava.times.includes(time)) return { ate: trava.inscritosAte, estreia: 'COPA', fora: foraDoTimeTravado(trava, time) };
  const doTime = calendario.filter((p) => p.mandante === time || p.visitante === time).sort((a, b) => a.apito.localeCompare(b.apito));
  const proximo = doTime.find((p) => p.situacao !== 'ENCERRADA');
  const ultimo = doTime.filter((p) => p.situacao === 'ENCERRADA').at(-1);
  const daCopa = (p: JogoDoCalendario) => etapaDa(p.fase, p.rodada) === 'COPA';
  const jogosDaCopa = calendario.filter((p) => daCopa(p) && !p.amistoso);
  const comecou = calendario.some((p) => p.fase === 'LIGA' && p.situacao !== 'AGENDADA');
  const copaEmAndamento = jogosDaCopa.length > 0 && !comecou && !jogosDaCopa.some((p) => p.copa === 'FINAL' && p.situacao === 'ENCERRADA');
  if (proximo && (daCopa(proximo) || (proximo.fase === 'LIGA' && copaEmAndamento))) {
    const primeiro = jogosDaCopa.map((p) => p.apito).sort()[0];
    return primeiro ? { ate: new Date(Date.parse(primeiro) - CORTE_MINUTOS * 60_000).toISOString(), estreia: 'LIGA' } : null;
  }
  const noMataMata = proximo ? proximo.fase === 'MATA_MATA' : !!ultimo && ultimo.classificado === time && etapaDa(ultimo.fase, ultimo.rodada) === 'SEMIFINAL';
  if (!noMataMata) return null;
  const ultimoDaLiga = doTime.filter((p) => p.fase === 'LIGA').at(-1);
  return ultimoDaLiga ? { ate: new Date(Date.parse(ultimoDaLiga.apito) - CORTE_MINUTOS * 60_000).toISOString(), estreia: 'TEMPORADA' } : null;
}

/** Fica fora da Copa ou do Mata-mata: entrou no Elenco depois do limite. */
export function foraDoMataMata(j: { inscritoEm: string }, inscritosAte: string | null): boolean {
  return inscritosAte !== null && Date.parse(j.inscritoEm) > Date.parse(inscritosAte);
}
