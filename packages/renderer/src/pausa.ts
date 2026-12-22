/**
 * Cartela das paradas do jogo (T6, ADR-0208): no Intervalo e antes da Prorrogação, o placar, os
 * números, quem marcou, quem troca e a Postura que muda. Só com o que já aconteceu até ali. Vale
 * no Ao Vivo, no Replay e no Reels.
 */
import { FALA_DO_TIME, IDENTIDADE, estatisticasDaPartida, type TimeId } from '@liga/shared';
import type { Lado, LanceT4, ResultadoPartida } from '@liga/sim';
import { FONTE_DISPLAY, FONTE_TEXTO, desenharEscudo, desenharTabuaDoPlacar, plaquinha, rotulo, type OpcoesDesenho } from './desenho.js';
import { ALTURA_ESCUDO, LARGURA_ESCUDO } from './escudos.js';
import { COLUNAS, COR, LINHAS, type Pincel } from './pixel.js';
import { DURACAO_TROCA, type Troca } from './substituicao.js';
import type { Pausa, Timeline } from './timeline.js';

const LADOS = ['mandante', 'visitante'] as const;
const entre = (f: number, a: number, b: number) => {
  const x = Math.min(1, Math.max(0, (f - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

/** Quando a cartela entra e sai (s de Timeline): depois do apito e antes de os Times voltarem. */
const ENTRA = 40;
const SAI = 10;

export interface ResumoDaPausa {
  placar: Record<Lado, number>;
  numeros: ReturnType<typeof estatisticasDaPartida>;
  gols: Record<Lado, { ocupante: number; minuto: number }[]>;
  trocas: Record<Lado, Troca[]>;
  /** A Postura do 2º tempo, só de quem mudou (no Intervalo). */
  postura: Partial<Record<Lado, string>>;
}

const NOME_DA_POSTURA = { OFENSIVA: 'Ofensiva', EQUILIBRADA: 'Equilibrada', DEFENSIVA: 'Defensiva' } as const;

export function resumoDaPausa(tl: Timeline, pausa: Pausa): ResumoDaPausa {
  const r = tl.resultado;
  const antes = tl.janelas.filter((j) => j.inicio < pausa.inicio);
  const golsDe = (lado: Lado) =>
    antes.flatMap((j) => {
      const autor = j.lance.finalizador;
      return j.lance.tipo === 'GOL' && j.lance.ataque === lado && autor ? [{ ocupante: tl.ocupanteEm(autor, j.resolucao), minuto: j.lance.minuto }] : [];
    });
  const trocasDe = (lado: Lado) => tl.trocas.filter((x) => x.lado === lado && x.t >= pausa.inicio && x.t < pausa.fim);
  const depois = r.posturaNoSegundoTempo;
  const postura: ResumoDaPausa['postura'] = {};
  if (pausa.tipo === 'INTERVALO' && depois && r.postura) for (const l of LADOS) if (depois[l] !== r.postura[l]) postura[l] = NOME_DA_POSTURA[depois[l]];
  return {
    placar: tl.placarEm(pausa.inicio),
    numeros: estatisticasDaPartida(antes.map((j) => j.lance)),
    gols: { mandante: golsDe('mandante'), visitante: golsDe('visitante') },
    trocas: { mandante: trocasDe('mandante'), visitante: trocasDe('visitante') },
    postura,
  };
}

/** Chutes, chutes no gol e defesas numa tábua de 168 de altura, a partir de `y`. `p` vai de 0 a 1. */
export function tabuaDosNumeros(pin: Pincel, times: Record<Lado, TimeId>, lances: readonly LanceT4[] | ResultadoPartida['lances'], y: number, p: number, o: Pick<OpcoesDesenho, 'fonteDisplay' | 'fonteTexto'>): void {
  const display = o.fonteDisplay ?? FONTE_DISPLAY;
  const texto = o.fonteTexto ?? FONTE_TEXTO;
  const e = estatisticasDaPartida(lances);
  const cor = { mandante: IDENTIDADE[times.mandante].primaria, visitante: IDENTIDADE[times.visitante].primaria };
  const x = 22;
  const w = COLUNAS - 44;
  const base = pin.ctx.globalAlpha;
  pin.tabua(x, y, w, 168);
  // Os Times em cima de cada coluna: escudo pequeno e o nome (o placar já está no topo).
  desenharEscudo(pin, times.mandante, x + 10, y + 9, 1);
  desenharEscudo(pin, times.visitante, x + w - 10 - LARGURA_ESCUDO, y + 9, 1);
  pin.texto(FALA_DO_TIME[times.mandante].curto, x + 14 + LARGURA_ESCUDO, y + 9 + ALTURA_ESCUDO / 2, 9, texto, COR.placa, { peso: 700, alinhar: 'left' });
  pin.texto(FALA_DO_TIME[times.visitante].curto, x + w - 14 - LARGURA_ESCUDO, y + 9 + ALTURA_ESCUDO / 2, 9, texto, COR.placa, { peso: 700, alinhar: 'right' });

  const linhas = [
    { nome: 'Chutes', m: e.mandante.chutes, v: e.visitante.chutes },
    { nome: 'Chutes no gol', m: e.mandante.noGol, v: e.visitante.noGol },
    { nome: 'Defesas do goleiro', m: e.mandante.defesas, v: e.visitante.defesas },
  ];
  const meio = COLUNAS / 2;
  const larguraBarra = w / 2 - 34;
  linhas.forEach((l, k) => {
    pin.ctx.globalAlpha = base * entre(p, 0.08 + k * 0.08, 0.2 + k * 0.08);
    const ly = y + 46 + k * 40;
    pin.texto(l.nome, meio, ly, 9, texto, '#FFFFFF', { peso: 700 });
    const maior = Math.max(1, l.m, l.v);
    const crescer = entre(p, 0.12 + k * 0.08, 0.32 + k * 0.08);
    const wm = Math.round((larguraBarra * l.m * crescer) / maior);
    const wv = Math.round((larguraBarra * l.v * crescer) / maior);
    const by = ly + 9;
    pin.r(meio - 3 - larguraBarra, by, larguraBarra, 8, 'rgba(0,0,0,0.25)');
    pin.r(meio + 3, by, larguraBarra, 8, 'rgba(0,0,0,0.25)');
    if (wm) pin.r(meio - 3 - wm, by, wm, 8, cor.mandante);
    if (wv) pin.r(meio + 3, by, wv, 8, cor.visitante);
    plaquinha(pin, x + 16, by - 5, 22, 18, String(l.m), display);
    plaquinha(pin, x + w - 16, by - 5, 22, 18, String(l.v), display);
  });
  pin.ctx.globalAlpha = base;
}

/** Quantos gols por Time cabem na cartela; o resto vira "+2 gols". */
const GOLS_NA_CARTELA = 5;

/** A cartela inteira. `s` são os segundos (de tela) desde que ela entrou; `alfa`, a opacidade dela. */
export function desenharCartelaDaPausa(pin: Pincel, tl: Timeline, pausa: Pausa, s: number, alfa: number, o: OpcoesDesenho): void {
  const display = o.fonteDisplay ?? FONTE_DISPLAY;
  const texto = o.fonteTexto ?? FONTE_TEXTO;
  const r = resumoDaPausa(tl, pausa);
  const times = tl.resultado.times;
  const c = pin.ctx;
  c.save();
  c.globalAlpha = alfa * 0.9;
  pin.r(0, 0, COLUNAS, LINHAS, COR.mata);
  c.globalAlpha = alfa;
  desenharTabuaDoPlacar(pin, COLUNAS / 2, 22, 1.12, times, r.placar, display);
  const intervalo = pausa.tipo === 'INTERVALO';
  const titulo = intervalo ? 'Intervalo' : 'Prorrogação';
  pin.texto(titulo, COLUNAS / 2, 82, pin.caber(titulo, 240, 26, display), display, COR.amarelo, { contorno: COR.contorno });
  if (!intervalo) pin.texto('Tudo igual: mais dois tempos de 15 minutos', COLUNAS / 2, 100, 8.5, texto, COR.placa, { peso: 700 });
  const topo = intervalo ? 100 : 112;
  tabuaDosNumeros(pin, times, tl.janelas.filter((j) => j.inicio < pausa.inicio).map((j) => j.lance), topo, Math.min(1, s / 3), o);

  for (const lado of LADOS) {
    const x = lado === 'mandante' ? 24 : COLUNAS / 2 + 6;
    const largura = COLUNAS / 2 - 30;
    let y = topo + 184;
    const linha = (icone: string, cor: string, t: string) => {
      pin.texto(icone, x + 4, y, 8.5, texto, cor, { peso: 700 });
      pin.texto(t, x + 13, y, pin.caber(t, largura - 13, 9, texto, 700), texto, '#FFFFFF', { peso: 700, alinhar: 'left' });
      y += 14;
    };
    const nome = (k: number) => rotulo(o, lado, k) ?? 'Base';
    for (const g of r.gols[lado].slice(0, GOLS_NA_CARTELA)) linha('●', COR.amarelo, `${nome(g.ocupante)} ${g.minuto}'`);
    const resto = r.gols[lado].length - GOLS_NA_CARTELA;
    if (resto > 0) linha('+', COR.amarelo, `${resto} ${resto === 1 ? 'gol' : 'gols'}`);
    if (r.trocas[lado].length) y += 4;
    for (const t of r.trocas[lado]) {
      linha('▼', '#FF6B5B', nome(t.saiu));
      linha('▲', '#3DDC64', nome(t.ocupante));
    }
    if (r.postura[lado]) {
      y += 4;
      linha('»', '#FF9F43', `Postura: ${r.postura[lado]}`);
    }
  }
  c.restore();
}

/** No Ao Vivo e no Replay: a cartela da parada em `t`, se ela está na tela. */
export function cartelaDaPausaEm(tl: Timeline, t: number): { pausa: Pausa; s: number; alfa: number } | null {
  const pausa = tl.pausaEm(t);
  if (!pausa || pausa.tipo === 'VIRADA') return null;
  const de = pausa.inicio + ENTRA;
  // No Intervalo, os últimos 3 s mostram os Times de volta e a placa das trocas.
  const ate = pausa.fim - (pausa.tipo === 'INTERVALO' ? DURACAO_TROCA : 0) - SAI;
  if (t < de || t >= ate) return null;
  return { pausa, s: (t - de) / 20, alfa: Math.min(1, (t - de) / 10, (ate - t) / 10) };
}
