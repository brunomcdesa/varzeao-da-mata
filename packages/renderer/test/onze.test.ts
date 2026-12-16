import { describe, expect, it } from 'vitest';
import { habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type FormacaoT4, type PosicaoT4, type TimeId } from '@liga/shared';
import { simularPartidaT4, type EscalacaoT4, type LanceT4, type ResultadoPartida } from '@liga/sim';
import { efeitosDoSite } from '../src/efeitosDoSite.js';
import { montarNarracao } from '../src/narracao.js';
import { Roteiro } from '../src/roteiro.js';
import { Timeline, VELOCIDADE_AO_VIVO, posicoesBase } from '../src/timeline.js';
import { ZOOM_DO_ONZE } from '../src/video.js';

const esc = (time: TimeId, f: FormacaoT4, ovr = 70): EscalacaoT4 => ({
  time,
  jogadores: posicoesDaFormacaoT4(f).map((p, i) => ({ jogadorId: `${time}${i}`, posicao: p, ovr, habilidades: habilidadesDoPerfilT4(p, ovr) })),
  banco: (['ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as PosicaoT4[]).map((p, i) => ({ jogadorId: `${time}b${i}`, posicao: p, ovr: ovr - 3, habilidades: habilidadesDoPerfilT4(p, ovr - 3) })),
});

function partida(seed: number, fa: FormacaoT4 = '4-3-3', fb: FormacaoT4 = '4-4-2') {
  const e = { mandante: esc('ONC', fa), visitante: esc('CAP', fb) };
  const r = simularPartidaT4({ ...e, seed, fase: 'LIGA', formacao: { mandante: fa, visitante: fb }, postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL' });
  const escalacoes = e as unknown as Record<'mandante' | 'visitante', Escalacao>;
  return { r: r as unknown as ResultadoPartida, escalacoes, tl: new Timeline(r as unknown as ResultadoPartida, escalacoes) };
}

describe('Onze em campo no desenho (ADR-0148/0160)', () => {
  it('cada Posição no seu lugar: laterais e pontas nas beiradas, o primeiro à esquerda de quem ataca', () => {
    const { escalacoes } = partida(1);
    const b = posicoesBase(escalacoes.mandante, 'mandante');
    const pos = escalacoes.mandante.jogadores.map((j) => j.posicao);
    const de = (p: string) => b.filter((_, i) => pos[i] === p);
    expect(de('LAT').map((x) => x.x)).toEqual([0.12, 0.88]);
    expect(de('PON').map((x) => x.x)).toEqual([0.12, 0.88]);
    expect(de('GOL')[0]!.y).toBeGreaterThan(de('ZAG')[0]!.y);
    expect(de('ZAG')[0]!.y).toBeGreaterThan(de('VOL')[0]!.y);
    expect(de('MEI')[0]!.y).toBeGreaterThan(de('ATA')[0]!.y);
    // O visitante é espelhado.
    expect(posicoesBase(escalacoes.visitante, 'visitante')).toHaveLength(11);
  });

  it('todas as rotas viram jogada: corte, cruzamento, lançamento e o cruzamento cortado', () => {
    const estilos = new Set<string>();
    for (let seed = 1; seed <= 25; seed++) {
      const { r, tl } = partida(seed);
      r.lances.forEach((l, i) => {
        const t4 = l as LanceT4;
        const p = tl.planos[i]!;
        if (t4.rota === 'LADO' && t4.corte && l.tipo !== 'DESARME' && l.tipo !== 'FALTA') expect(p.estilo).toBe('CORTE');
        if (t4.rota === 'LADO' && t4.cruzamento && l.finalizador && l.tipo !== 'DESARME') expect(p.estilo).toBe('CRUZAMENTO');
        if (t4.rota === 'LANCAMENTO' && l.finalizador && l.tipo !== 'DESARME') expect(p.estilo).toBe('LANCAMENTO');
        estilos.add(p.estilo);
      });
      // A Partida inteira desenha sem erro, com os 22 em campo.
      for (let t = 0; t <= tl.duracao; t += 300) expect(tl.estado(t).jogadores.length).toBeGreaterThanOrEqual(20);
    }
    expect([...estilos]).toEqual(expect.arrayContaining(['CORTE', 'CRUZAMENTO', 'LANCAMENTO', 'TABELA', 'DESARME']));
  });

  it('no Ao Vivo a câmera segue a bola, mais perto', () => {
    const { tl } = partida(3);
    const cams = [600, 2400, 5000, 7600].map((t) => efeitosDoSite(tl, t).camera!);
    expect(cams.every((c) => c.zoom === ZOOM_DO_ONZE)).toBe(true);
    expect(new Set(cams.map((c) => Math.round(c.cy))).size).toBeGreaterThan(1);
    expect(VELOCIDADE_AO_VIVO).toBe(20);
  });

  it('o Narrador fala da corrida, do corte e do cruzamento pela beirada', () => {
    const textos: string[] = [];
    for (let seed = 1; seed <= 8; seed++) {
      const { r, escalacoes } = partida(seed);
      const tl = new Timeline(r, escalacoes);
      textos.push(...montarNarracao(new Roteiro(tl)).map((f) => f.texto));
    }
    expect(textos.some((t) => /pela (esquerda|direita)/.test(t))).toBe(true);
  });
});

describe('Cruzamento com gente na área (T4)', () => {
  it('a bola cruzada chega perto do gol, com atacantes na área, para os dois lados do campo', () => {
    const vistos = { mandante: 0, visitante: 0 };
    for (let seed = 1; seed <= 12; seed++) {
      const { r, escalacoes, tl } = partida(seed);
      (r.lances as LanceT4[]).forEach((l, i) => {
        if (!l.cruzamento) return;
        vistos[l.ataque]++;
        const j = tl.janelas[i]!;
        // O instante do cabeceio: a resolução no corte, um pouco antes dela quando sai o chute.
        const t = l.tipo === 'DESARME' || (l.tipo === 'BLOQUEIO' && !l.finalizador) ? j.resolucao : j.inicio + 0.7 * (j.fim - j.inicio);
        const prof = (y: number) => Math.abs(y - (l.ataque === 'mandante' ? 0 : 1));
        expect(prof(tl.bolaNoInstante(t).pos.y)).toBeLessThan(0.2);
        const naArea = escalacoes[l.ataque].jogadores.filter((_, indice) => {
          if (indice === l.criador.indice) return false;
          const p = tl.posicaoNoInstante({ lado: l.ataque, indice }, t);
          return prof(p.y) < 0.2 && Math.abs(p.x - 0.5) < 0.32;
        });
        expect(naArea.length).toBeGreaterThanOrEqual(1);
      });
    }
    expect(vistos.mandante).toBeGreaterThan(5);
    expect(vistos.visitante).toBeGreaterThan(5);
  });
});

describe('Cabeceio e goleiro (T4)', () => {
  it('a bola chega e sai na altura da cabeça de quem cabeceia, e no chão quando não há cabeceio', () => {
    let vistos = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { r, tl } = partida(seed);
      (r.lances as LanceT4[]).forEach((l, i) => {
        const j = tl.janelas[i]!;
        const em = (f: number) => tl.bolaNoInstante(j.inicio + f * (j.fim - j.inicio));
        if (l.cruzamento && l.finalizador && l.tipo !== 'DESARME') {
          vistos++;
          expect(em(0.699).cabeca).toBeGreaterThan(0.95);
          expect(em(0.702).cabeca).toBeGreaterThan(0.9);
          expect(em(0.777).cabeca).toBeLessThan(0.1);
        }
        if (l.rota === 'MEIO' && l.finalizador) for (const f of [0.2, 0.4, 0.6, 0.7]) expect(em(f).cabeca).toBe(0);
      });
    }
    expect(vistos).toBeGreaterThan(5);
  });

  it('no escanteio o goleiro espera entre as traves, perto da linha', () => {
    let escanteios = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const { r, escalacoes, tl } = partida(seed);
      (r.lances as LanceT4[]).forEach((l, i) => {
        if (l.bolaParada !== 'ESCANTEIO') return;
        escanteios++;
        const def = l.ataque === 'mandante' ? 'visitante' : 'mandante';
        const indice = escalacoes[def].jogadores.findIndex((x) => x.posicao === 'GOL');
        const j = tl.janelas[i]!;
        for (const f of [0.35, 0.45, 0.55]) {
          const p = tl.posicaoNoInstante({ lado: def, indice }, j.inicio + f * (j.fim - j.inicio));
          expect(Math.abs(p.x - 0.5)).toBeLessThan(0.09);
          expect(Math.abs(p.y - (l.ataque === 'mandante' ? 0 : 1))).toBeLessThan(0.06);
        }
      });
    }
    expect(escanteios).toBeGreaterThan(5);
  });
});

describe('Falta cobrada de onde foi (T4)', () => {
  it('a bola da cobrança fica onde a falta foi feita, do mesmo lado do campo', () => {
    const lados = { esquerda: 0, direita: 0 };
    for (let seed = 1; seed <= 60; seed++) {
      const { r, tl } = partida(seed);
      (r.lances as LanceT4[]).forEach((l, i) => {
        const cobranca = r.lances[i + 1];
        if (l.tipo !== 'FALTA' || !cobranca || cobranca.bolaParada === 'PENALTI') return;
        const foi = tl.posicaoNoInstante(l.criador, tl.janelas[i]!.resolucao);
        const bola = tl.bolaNoInstante(tl.janelas[i + 1]!.inicio + 1).pos;
        expect(Math.hypot(foi.x - bola.x, foi.y - bola.y)).toBeLessThan(0.04);
        if (bola.x < 0.5) lados.esquerda++;
        else lados.direita++;
      });
    }
    expect(lados.esquerda).toBeGreaterThan(5);
    expect(lados.direita).toBeGreaterThan(5);
  });
});
